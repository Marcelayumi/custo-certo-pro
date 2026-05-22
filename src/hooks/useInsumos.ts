/**
 * Insumos: migração gradual via VITE_USE_API_INSUMOS.
 */
import { useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/api/apiError';
import { isApiInsumosEnabled, logApi, logApiError } from '@/lib/api/config';
import {
  atualizarPayloadApiFromForm,
  criarPayloadApiFromForm,
  insumoApiParaLegado,
  isEmbalagemInsumo,
  type InsumoListItem,
} from '@/lib/api/insumoMappers';
import { logInsumoCatalogConsistency } from '@/lib/insumos/insumoCatalogLog';
import {
  INSUMOS_API_QUERY_KEY,
  INSUMOS_SUPABASE_QUERY_KEY,
} from '@/lib/insumos/queryKeys';
import { TECHNICAL_SHEETS_API_QUERY_KEY } from '@/lib/fichas/queryKeys';
import { FICHAS_TECNICAS_QUERY_KEY } from '@/lib/products/queryKeys';
import {
  createInsumo,
  deleteInsumo,
  fetchInsumos,
  updateInsumo,
} from '@/services/api/insumoService';
import type { UnidadeBase } from '@/types';
import { useIngredientes as useIngredientesSupabase } from '@/hooks/useIngredientes';

export type InsumosDataSource = 'api' | 'supabase';

export type InsumoInput = {
  nome: string;
  unidade_base: UnidadeBase;
  custo_embalagem: number;
  quantidade_embalagem: number;
  categoria: 'ingrediente' | 'embalagem';
};

function useInsumosApi() {
  const queryClient = useQueryClient();

  const {
    data: insumos = [],
    isLoading,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: INSUMOS_API_QUERY_KEY,
    queryFn: async () => {
      const list = await fetchInsumos();
      logApi('insumos', `GET /insumos — ${list.length} item(ns)`);
      return list.map(insumoApiParaLegado);
    },
    enabled: isApiInsumosEnabled(),
  });

  const lastLogKey = useRef('');
  useEffect(() => {
    if (isLoading) return;
    const key = `api:${insumos.length}`;
    if (lastLogKey.current === key) return;
    lastLogKey.current = key;
    const emb = insumos.filter((i) => isEmbalagemInsumo(i)).length;
    logInsumoCatalogConsistency({
      dataSource: 'api',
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
      queryClient.invalidateQueries({ queryKey: INSUMOS_API_QUERY_KEY });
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
        atualizarPayloadApiFromForm(form, { version, ativo })
      );
      return insumoApiParaLegado(updated);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: INSUMOS_API_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: FICHAS_TECNICAS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: TECHNICAL_SHEETS_API_QUERY_KEY });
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
      queryClient.invalidateQueries({ queryKey: INSUMOS_API_QUERY_KEY });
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
    dataSource: 'api' as const,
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

/** Ponto único para a tela de Ingredientes (Ficha Técnica ainda usa useIngredientes até Fase 2). */
export function useInsumos() {
  const apiEnabled = isApiInsumosEnabled();
  const supabase = useIngredientesSupabase();
  const api = useInsumosApi();

  if (apiEnabled) {
    return api;
  }

  return {
    insumos: supabase.ingredientes as InsumoListItem[],
    isLoading: supabase.isLoading,
    error: supabase.error,
    errorMessage: supabase.error ? String(supabase.error) : null,
    isOffline: false,
    dataSource: 'supabase' as const,
    refetch: () => {},
    isFetching: false,
    adicionar: (input: InsumoInput) => {
      const nome =
        input.categoria === 'embalagem' ? `[EMB] ${input.nome}` : input.nome;
      supabase.adicionar({
        nome,
        unidade_base: input.unidade_base,
        custo_embalagem: input.custo_embalagem,
        quantidade_embalagem: input.quantidade_embalagem,
      });
    },
    atualizar: (input: { id: string } & InsumoInput) => {
      const { id, categoria, nome, ...rest } = input;
      const nomeCompleto = categoria === 'embalagem' ? `[EMB] ${nome}` : nome;
      supabase.atualizar({ id, nome: nomeCompleto, ...rest });
    },
    remover: supabase.remover,
    adicionando: supabase.adicionando,
    atualizando: supabase.atualizando,
    removendo: supabase.removendo,
  };
}

export function isInsumosApiMode(): boolean {
  return isApiInsumosEnabled();
}

export { isEmbalagemInsumo, nomeFormularioInsumo, nomeExibicaoInsumo } from '@/lib/api/insumoMappers';
