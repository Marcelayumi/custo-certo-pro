import type { DashboardApiResponse } from '@/types/dashboard';
import { logApi } from '@/lib/api/config';
import { apiGet } from './apiClient';

/**
 * GET /api/v1/dashboard?mes=yyyy-MM
 * Base: VITE_API_BASE_URL → http://localhost:8080/api/v1
 */
export async function fetchDashboard(
  mes?: string,
  signal?: AbortSignal
): Promise<DashboardApiResponse> {
  const data = await apiGet<DashboardApiResponse>('dashboard', {
    params: mes ? { mes } : undefined,
    signal,
  });
  logApi('dashboard', 'Resposta recebida', { mes: data?.mes, faturamentoTotal: data?.faturamentoTotal });
  return data;
}
