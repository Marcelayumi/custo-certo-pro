/**
 * Fichas técnicas: leitura via API Java.
 */
import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getApiErrorMessage } from '@/lib/api/apiError';
import { logApi } from '@/lib/api/config';
import {
  fichaApiParaFichaLegado,
  fichaApiResumoParaLegado,
} from '@/lib/api/fichaTecnicaMappers';
import { technicalSheetsApiQueryKey } from '@/lib/fichas/queryKeys';
import type { FichaResumo } from '@/lib/products/enrichProdutos';
import { fetchFichasTecnicasResumo } from '@/services/api/fichaTecnicaService';
import { apiQueryRetry } from '@/hooks/apiQueryRetry';
import { useTenantId } from '@/lib/auth/tenantScope';
import type { FichaTecnica } from '@/types';

export type FichaLegado = FichaTecnica & {
  produto_id: string;
  custoUnitarioProducao?: number;
  revisaoAtual?: number;
  possuiEmbalagem?: boolean;
  quantidadeItens?: number;
};

export function useTechnicalSheets() {
  const tenantId = useTenantId();
  const queryKey = technicalSheetsApiQueryKey(tenantId ?? '__no-tenant__');

  const apiQuery = useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const list = await fetchFichasTecnicasResumo(signal);
      logApi('fichas', `GET /fichas-tecnicas — ${list.length} resumo(s)`);
      return list;
    },
    enabled: !!tenantId,
    retry: apiQueryRetry,
    staleTime: 60_000,
  });

  const apiItems = apiQuery.data ?? [];

  return useMemo(() => {
    const fichasResumo = apiItems.map(fichaApiResumoParaLegado);
    const fichasLegado = apiItems.map(fichaApiParaFichaLegado) as FichaLegado[];
    return {
      fichasResumo,
      fichasLegado,
      isLoading: apiQuery.isLoading,
      error: apiQuery.error,
      errorMessage: apiQuery.error ? getApiErrorMessage(apiQuery.error) : null,
      isOffline: !!apiQuery.error,
      refetch: apiQuery.refetch,
      isFetching: apiQuery.isFetching,
    };
  }, [
    apiItems,
    apiQuery.isLoading,
    apiQuery.error,
    apiQuery.refetch,
    apiQuery.isFetching,
  ]);
}

export type { FichaResumo };
