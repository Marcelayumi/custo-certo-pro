/**
 * Fichas técnicas: leitura gradual via VITE_USE_API_FICHAS (Fase 2).
 * Escrita permanece em useFichasTecnicas (Supabase) até Fase 3.
 */
import { useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getApiErrorMessage } from '@/lib/api/apiError';
import { isApiFichasEnabled, logApi } from '@/lib/api/config';
import {
  fichaApiParaFichaLegado,
  fichaApiResumoParaLegado,
  supabaseFichaParaResumo,
} from '@/lib/api/fichaTecnicaMappers';
import { logFichaFallbackActive } from '@/lib/fichas/fichaCatalogLog';
import { TECHNICAL_SHEETS_API_QUERY_KEY } from '@/lib/fichas/queryKeys';
import type { FichaResumo } from '@/lib/products/enrichProdutos';
import { fetchFichasTecnicasResumo } from '@/services/api/fichaTecnicaService';
import {
  useFichasTecnicas,
  type FichaTecnicaComJoin,
} from '@/hooks/useFichasTecnicas';

export type TechnicalSheetsDataSource = 'api' | 'supabase';

function useTechnicalSheetsApiQuery() {
  return useQuery({
    queryKey: TECHNICAL_SHEETS_API_QUERY_KEY,
    queryFn: async ({ signal }) => {
      const list = await fetchFichasTecnicasResumo(signal);
      logApi('fichas', `GET /fichas-tecnicas — ${list.length} resumo(s)`);
      return list;
    },
    enabled: isApiFichasEnabled(),
    retry: 1,
  });
}

function useTechnicalSheetsSupabaseRead(enabled: boolean) {
  const { fichas, isLoading, error } = useFichasTecnicas({ enabled });

  const fichasResumo = useMemo(
    () => fichas.map((f) => supabaseFichaParaResumo(f)),
    [fichas]
  );

  return {
    fichasResumo,
    fichasLegado: fichas as FichaTecnicaComJoin[],
    isLoading,
    error,
    errorMessage: error ? String(error) : null,
    isOffline: false,
    dataSource: 'supabase' as const,
    refetch: () => {},
    isFetching: false,
    fichasFallbackActive: false,
  };
}

/**
 * Leitura unificada de fichas (API ou Supabase, com fallback se API falhar).
 * Não expõe salvar/remover — use useFichasTecnicas para escrita.
 */
export function useTechnicalSheets() {
  const apiEnabled = isApiFichasEnabled();
  const apiQuery = useTechnicalSheetsApiQuery();

  const apiItems = apiQuery.data ?? [];
  const apiOffline = apiEnabled && !apiQuery.isLoading && !!apiQuery.error;

  const supabaseReadEnabled =
    !apiEnabled || apiOffline;

  const supabase = useTechnicalSheetsSupabaseRead(supabaseReadEnabled);

  useEffect(() => {
    if (apiOffline && apiQuery.error) {
      logFichaFallbackActive(getApiErrorMessage(apiQuery.error));
    }
  }, [apiOffline, apiQuery.error]);

  const apiResult = useMemo(() => {
    const fichasResumo = apiItems.map(fichaApiResumoParaLegado);
    const fichasLegado = apiItems.map(fichaApiParaFichaLegado) as FichaTecnicaComJoin[];
    return {
      fichasResumo,
      fichasLegado,
      isLoading: apiQuery.isLoading,
      error: apiQuery.error,
      errorMessage: apiQuery.error ? getApiErrorMessage(apiQuery.error) : null,
      isOffline: !!apiQuery.error,
      dataSource: 'api' as const,
      refetch: apiQuery.refetch,
      isFetching: apiQuery.isFetching,
      fichasFallbackActive: false,
    };
  }, [
    apiItems,
    apiQuery.isLoading,
    apiQuery.error,
    apiQuery.refetch,
    apiQuery.isFetching,
  ]);

  if (!apiEnabled) {
    return supabase;
  }

  if (apiOffline) {
    return { ...supabase, fichasFallbackActive: true };
  }

  return apiResult;
}

export function isTechnicalSheetsApiMode(): boolean {
  return isApiFichasEnabled();
}

export type { FichaResumo };
