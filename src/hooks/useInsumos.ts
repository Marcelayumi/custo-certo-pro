/**
 * Insumos via API Java.
 */
import { useEffect, useRef } from 'react';
import { apiQueryRetry } from '@/hooks/apiQueryRetry';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/api/apiError';
import { logApi, logApiError } from '@/lib/api/config';
import {
  atualizarPayloadApiFromForm,
  criarPayloadApiFromForm,
  insumoApiParaLegado,
  isEmbalagemInsumo,
  type InsumoListItem,
} from '@/lib/api/insumoMappers';
import { logInsumoCatalogConsistency } from '@/lib/insumos/insumoCatalogLog';
import { insumosApiQueryKey } from '@/lib/insumos/queryKeys';
import { technicalSheetsApiQueryKey } from '@/lib/fichas/queryKeys';
import { useTenantId } from '@/lib/auth/tenantScope';
import {
  capturarSnapshotAntesMutacao,
  registrarImpactoInsumoAtualizado,
} from '@/lib/precificacao/registrarImpactoMutacao';
import {
  createInsumo,
  deleteInsumo,
  fetchInsumos,
  fetchProdutosDependentesDoInsumo,
  updateInsumo,
} from '@/services/api/insumoService';
import type { UnidadeBase } from '@/types';

export type InsumoInput = {
  nome: string;
  unidade_base: UnidadeBase;
  custo_embalagem: number;
  quantidade_embalagem: number;
  categoria: 'ingrediente' | 'embalagem';
};

/** Ponto único: Ingredientes, Ficha Técnica e catálogo. */
export function useInsumos() {
  const queryClient = useQueryClient();
  const tenantId = useTenantId();
  const queryKey = insumosApiQueryKey(tenantId ?? '__no-tenant__');

  const {
    data: insumos = [],
    isLoading,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey,
    queryFn: async () => {
      const list = await fetchInsumos();
      logApi('insumos', `GET /insumos — ${list.length} item(ns)`);
      return list.map(insumoApiParaLegado);
    },
    enabled: !!tenantId,
    retry: apiQueryRetry,
    staleTime: 60_000,
  });

  const lastLogKey = useRef('');
  useEffect(() => {
    if (isLoading) return;
    const key = `api:${insumos.length}`;
    if (lastLogKey.current === key) return;
    lastLogKey.current = key;
    const emb = insumos.filter((i) => isEmbalagemInsumo(i)).length;
    logInsumoCatalogConsistency({
      total: insumos.length,
      ingredientes: insumos.length - emb,
      embalagens: emb,
    });
  }, [isLoading, insumos]);

  const adicionarMutation = useMutation({
    mutationFn: async (input: InsumoInput) => {
      const created = await createInsumo(criarPayloadApiFromForm(input));
      return insumoApiParaLegado(created);
    },
    onSuccess: () => {
      if (tenantId) {
        queryClient.invalidateQueries({ queryKey: insumosApiQueryKey(tenantId) });
      }
      toast.success('Salvo com sucesso');
    },
    onError: (err) => {
      logApiError('insumos-create', err);
      toast.error(getApiErrorMessage(err));
    },
  });

  const atualizarMutation = useMutation({
    mutationFn: async (
      input: { id: string; version?: number | null; ativo?: boolean } & InsumoInput
    ) => {
      const { id, version, ativo, ...form } = input;
      const updated = await updateInsumo(
        id,
        atualizarPayloadApiFromForm(form, { version, ativo }),
      );
      return insumoApiParaLegado(updated);
    },
    onMutate: async (input) => {
      if (!tenantId) return undefined;
      const anterior = insumos.find((item) => item.id === input.id);
      if (!anterior) return undefined;
      return {
        anterior,
        snapshotsAntes: capturarSnapshotAntesMutacao(queryClient, tenantId),
      };
    },
    onSuccess: async (updated, _input, context) => {
      if (tenantId && context?.anterior) {
        let produtoIdsDiretos: string[] = [];
        try {
          produtoIdsDiretos = await fetchProdutosDependentesDoInsumo(updated.id);
        } catch (err) {
          logApiError('insumos-dependentes', err);
        }
        registrarImpactoInsumoAtualizado(
          tenantId,
          context.anterior,
          updated,
          context.snapshotsAntes,
          produtoIdsDiretos,
        );
      }
      if (tenantId) {
        queryClient.invalidateQueries({ queryKey: insumosApiQueryKey(tenantId) });
        queryClient.invalidateQueries({ queryKey: technicalSheetsApiQueryKey(tenantId) });
      }
      toast.success('Alterações atualizadas');
    },
    onError: (err) => {
      logApiError('insumos-update', err);
      toast.error(getApiErrorMessage(err));
    },
  });

  const removerMutation = useMutation({
    mutationFn: async (id: string) => {
      await deleteInsumo(id);
    },
    onSuccess: () => {
      if (tenantId) {
        queryClient.invalidateQueries({ queryKey: insumosApiQueryKey(tenantId) });
      }
      toast.success('Item excluído com sucesso');
    },
    onError: (err) => {
      logApiError('insumos-delete', err);
      const msg = getApiErrorMessage(err);
      toast.error(
        msg.includes('FICHA') || msg.includes('ficha')
          ? 'Não foi possível excluir. Este item está sendo usado em alguma ficha técnica.'
          : msg
      );
    },
  });

  return {
    insumos: insumos as InsumoListItem[],
    isLoading,
    error,
    errorMessage: error ? getApiErrorMessage(error) : null,
    isOffline: !!error,
    refetch,
    isFetching,
    adicionar: adicionarMutation.mutate,
    atualizar: atualizarMutation.mutate,
    remover: removerMutation.mutate,
    adicionarAsync: adicionarMutation.mutateAsync,
    atualizarAsync: atualizarMutation.mutateAsync,
    removerAsync: removerMutation.mutateAsync,
    adicionando: adicionarMutation.isPending,
    atualizando: atualizarMutation.isPending,
    removendo: removerMutation.isPending,
  };
}

export { isEmbalagemInsumo, nomeFormularioInsumo, nomeExibicaoInsumo } from '@/lib/api/insumoMappers';
