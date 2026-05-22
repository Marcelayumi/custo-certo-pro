/**
 * Save da ficha técnica: Supabase (legado) ou API Java (Fase 3), controlado por VITE_USE_API_FICHA_WRITE.
 * Sem dual-write automático.
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/api/apiError';
import {
  isApiFichaWriteEnabled,
  isApiProductsEnabled,
  logApi,
  logApiError,
} from '@/lib/api/config';
import { formularioParaFichaUpsertApi } from '@/lib/api/fichaTecnicaMappers';
import { atualizarTempoProducaoPayload } from '@/lib/api/productMappers';
import type { ProdutoListItem } from '@/lib/api/productMappers';
import { logFichaSaveApi, logFichaSaveFallback } from '@/lib/fichas/fichaCatalogLog';
import { invalidateFichaCatalogQueries } from '@/lib/fichas/invalidateCatalog';
import { saveFichaTecnicaApi } from '@/services/api/fichaTecnicaService';
import { updateProduct } from '@/services/api/productService';
import { useFichasTecnicas } from '@/hooks/useFichasTecnicas';

export type SalvarFichaInput = {
  produto_id: string;
  produto?: ProdutoListItem;
  itens: Array<{ ingrediente_id: string; quantidade: number }>;
  custo_embalagem: number;
  tempo_producao?: number;
};

export function useFichaTecnicaSave() {
  const queryClient = useQueryClient();
  const writeApi = isApiFichaWriteEnabled();
  const supabaseHook = useFichasTecnicas({ enabled: !writeApi });

  const apiMutation = useMutation({
    mutationFn: async (input: SalvarFichaInput) => {
      const tempoMinutos = Math.max(0, Math.floor(Number(input.tempo_producao) || 0));
      const payload = formularioParaFichaUpsertApi({ itens: input.itens });

      if (payload.itens.length === 0) {
        throw new Error('A ficha técnica deve ter pelo menos um insumo.');
      }

      logApi('ficha-write', `PUT /produtos/${input.produto_id}/ficha-tecnica — ${payload.itens.length} item(ns)`);
      const saved = await saveFichaTecnicaApi(input.produto_id, payload);

      if (isApiProductsEnabled() && input.produto) {
        const body = atualizarTempoProducaoPayload(input.produto, tempoMinutos);
        await updateProduct(input.produto_id, body);
        logApi('ficha-write', `PUT /produtos/${input.produto_id} — tempoProducaoMinutos=${tempoMinutos}`);
      }

      return saved;
    },
    retry: 1,
    onSuccess: (_data, variables) => {
      invalidateFichaCatalogQueries(queryClient, variables.produto_id);
      logFichaSaveApi(variables.produto_id);
      toast.success('Salvo com sucesso');
    },
    onError: (err) => {
      logApiError('ficha-write', err);
      toast.error(getApiErrorMessage(err));
    },
  });

  if (!writeApi) {
    return {
      writeSource: 'supabase' as const,
      salvar: supabaseHook.salvar,
      salvarAsync: async (input: SalvarFichaInput) => {
        logFichaSaveFallback('VITE_USE_API_FICHA_WRITE=false');
        await supabaseHook.salvarAsync(input);
      },
      salvando: supabaseHook.salvando,
    };
  }

  return {
    writeSource: 'api' as const,
    salvar: apiMutation.mutate,
    salvarAsync: apiMutation.mutateAsync,
    salvando: apiMutation.isPending,
  };
}

export function isFichaWriteApiMode(): boolean {
  return isApiFichaWriteEnabled();
}
