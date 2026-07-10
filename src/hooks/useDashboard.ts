import { useCallback, useEffect, useState } from 'react';
import { fetchDashboard } from '@/services/api/dashboardService';
import type { DashboardApiResponse } from '@/types/dashboard';
import { getApiErrorMessage } from '@/lib/api/apiError';
import { getApiBaseUrl, logApi, logApiError } from '@/lib/api/config';
import { ApiHttpError } from '@/services/api/apiClient';
import { useTenantId } from '@/lib/auth/tenantScope';

const RETRY_DELAY_MS = 1200;

export type DashboardDataSource = 'api' | 'fallback' | 'loading';

export interface UseDashboardResult {
  data: DashboardApiResponse | null;
  isLoading: boolean;
  error: Error | null;
  /** Mensagem pronta para UI */
  errorMessage: string | null;
  /** true quando a API falhou após retry — KPIs usam cálculo local */
  isOffline: boolean;
  /** Origem dos KPIs financeiros do dashboard */
  dataSource: DashboardDataSource;
  refetch: () => void;
}

/**
 * Dashboard executivo: GET {VITE_API_BASE_URL}/dashboard?mes=yyyy-MM
 */
export function useDashboard(mes: string): UseDashboardResult {
  const tenantId = useTenantId();
  const [data, setData] = useState<DashboardApiResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    setData(null);
    setError(null);
    setIsLoading(!!tenantId);
  }, [tenantId, mes]);

  const load = useCallback(async () => {
    if (!tenantId) {
      setData(null);
      setError(null);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    logApi('dashboard', `Carregando mês=${mes} tenant=${tenantId} base=${getApiBaseUrl()}`);

    const attempt = async (): Promise<DashboardApiResponse> => fetchDashboard(mes);

    try {
      const d = await attempt();
      setData(d);
      setError(null);
      logApi('dashboard', 'OK — usando dados do backend Java', { mes: d.mes });
    } catch (firstErr) {
      logApiError('dashboard', firstErr);
      let err: Error =
        firstErr instanceof Error ? firstErr : new Error(String(firstErr));
      const skipRetry =
        err instanceof ApiHttpError &&
        (err.isNetworkError || err.isTimeout || err.status === 0);
      if (!skipRetry) {
        await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
        try {
          const d = await attempt();
          setData(d);
          setError(null);
          logApi('dashboard', 'OK após retry', { mes: d.mes });
          return;
        } catch (secondErr) {
          err = secondErr instanceof Error ? secondErr : new Error(String(secondErr));
        }
      }
      setData(null);
      setError(err);
      if (err instanceof ApiHttpError) {
        logApi('dashboard', 'Detalhes', {
          status: err.status,
          cors: err.isCorsError,
          network: err.isNetworkError,
          timeout: err.isTimeout,
          url: err.url,
        });
      }
    } finally {
      setIsLoading(false);
    }
  }, [mes, tenantId]);

  useEffect(() => {
    void load();
  }, [load]);

  const isOffline = !!error;
  const dataSource: DashboardDataSource = isLoading
    ? 'loading'
    : data && !error
      ? 'api'
      : 'fallback';

  return {
    data,
    isLoading,
    error,
    errorMessage: error ? getApiErrorMessage(error) : null,
    isOffline,
    dataSource,
    refetch: load,
  };
}
