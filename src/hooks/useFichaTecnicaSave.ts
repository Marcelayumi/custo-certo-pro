/**

 * Save da ficha técnica via API Java.

 */

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { toast } from 'sonner';

import { getApiErrorMessage } from '@/lib/api/apiError';

import { logApi, logApiError } from '@/lib/api/config';

import {

  formularioParaFichaUpsertApi,

  type FichaFormComposicao,

  type FichaFormEmbalagem,

} from '@/lib/api/fichaTecnicaMappers';

import { atualizarTempoProducaoPayload, productApiParaLegado } from '@/lib/api/productMappers';

import type { ProdutoListItem } from '@/lib/api/productMappers';

import { dispatchFichaSavedEvent } from '@/lib/events/catalogEvents';

import { logFichaSaveApi } from '@/lib/fichas/fichaCatalogLog';

import { invalidateFichaCatalogQueries } from '@/lib/fichas/invalidateCatalog';
import { productsApiQueryKey } from '@/lib/products/queryKeys';
import { useTenantId } from '@/lib/auth/tenantScope';
import {
  capturarSnapshotAntesMutacao,
  registrarImpactoFichaTecnica,
} from '@/lib/precificacao/registrarImpactoMutacao';

import { saveFichaTecnicaApi } from '@/services/api/fichaTecnicaService';

import { fetchProdutosDependentesDePreparo, updateProduct } from '@/services/api/productService';



export type SalvarFichaInput = {

  produto_id: string;

  produto?: ProdutoListItem;

  composicao: FichaFormComposicao[];

  embalagens: FichaFormEmbalagem[];

  custo_embalagem: number;

  tempo_producao?: number;

};



export function useFichaTecnicaSave() {
  const queryClient = useQueryClient();
  const tenantId = useTenantId();



  const apiMutation = useMutation({

    mutationFn: async (input: SalvarFichaInput) => {

      const tempoMinutos = Math.max(0, Math.floor(Number(input.tempo_producao) || 0));

      const payload = formularioParaFichaUpsertApi({

        composicao: input.composicao,

        embalagens: input.embalagens,

      });



      if (payload.itens.length === 0) {

        throw new Error('A ficha técnica deve ter pelo menos um item na composição.');

      }



      logApi('ficha-write', `PUT /produtos/${input.produto_id}/ficha-tecnica — ${payload.itens.length} item(ns)`);

      const saved = await saveFichaTecnicaApi(input.produto_id, payload);



      if (input.produto && tenantId) {
        const body = atualizarTempoProducaoPayload(input.produto, tempoMinutos);
        const updatedProduto = await updateProduct(input.produto_id, body);
        logApi('ficha-write', `PUT /produtos/${input.produto_id} — tempoProducaoMinutos=${tempoMinutos}`);

        const productsKey = productsApiQueryKey(tenantId);
        queryClient.setQueryData<ProdutoListItem[]>(productsKey, (old) => {
          if (!old) return old;
          const mapped = productApiParaLegado(updatedProduto);
          return old.map((p) => (p.id === mapped.id ? mapped : p));
        });
      }



      return saved;

    },

    retry: 1,

    onMutate: async (variables) => {
      if (!tenantId) return undefined;
      return {
        snapshotsAntes: capturarSnapshotAntesMutacao(queryClient, tenantId),
        tempoAnterior: variables.produto?.tempo_producao ?? 0,
        rendimentoAnterior: variables.produto?.rendimento ?? 1,
      };
    },

    onSuccess: async (_data, variables, context) => {
      if (tenantId && context?.snapshotsAntes && variables.produto) {
        const produto = variables.produto;
        const tempoNovo = Math.max(0, Math.floor(Number(variables.tempo_producao) || 0));
        const tempoAnterior = Math.max(0, Math.floor(Number(context.tempoAnterior) || 0));
        const rendimentoAnterior = Number(context.rendimentoAnterior) || 1;
        const rendimentoNovo = Number(produto.rendimento) || 1;
        const rendimentoAlterado = Math.abs(rendimentoAnterior - rendimentoNovo) > 0.0001;
        const apenasTempoAlterado = tempoNovo !== tempoAnterior && !rendimentoAlterado;

        // Impacto coletivo apenas para bases de produção compartilhadas — nunca por tempo isolado.
        if (produto.tipo === 'preparo' && !apenasTempoAlterado) {
          let produtoIdsDiretos: string[] = [];
          try {
            produtoIdsDiretos = await fetchProdutosDependentesDePreparo(variables.produto_id);
          } catch (err) {
            logApiError('preparo-dependentes', err);
          }
          registrarImpactoFichaTecnica(
            tenantId,
            variables.produto_id,
            produto.nome,
            'rendimento-ficha',
            context.snapshotsAntes,
            produtoIdsDiretos,
            rendimentoAlterado ? rendimentoAnterior : undefined,
            rendimentoAlterado ? rendimentoNovo : undefined,
          );
        }
      }

      if (tenantId) {
        invalidateFichaCatalogQueries(queryClient, tenantId, variables.produto_id);
      }

      logFichaSaveApi(variables.produto_id);

      dispatchFichaSavedEvent({ produtoId: variables.produto_id });

      toast.success('Salvo com sucesso');

    },

    onError: (err) => {

      logApiError('ficha-write', err);

      toast.error(getApiErrorMessage(err));

    },

  });



  return {

    salvar: apiMutation.mutate,

    salvarAsync: apiMutation.mutateAsync,

    salvando: apiMutation.isPending,

  };

}


