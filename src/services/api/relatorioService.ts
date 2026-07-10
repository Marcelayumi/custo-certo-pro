import type { DemonstrativoMensalApi } from '@/types/relatorio';
import { apiGet } from './apiClient';

const BASE = 'relatorios/mensais';

/** GET /api/v1/relatorios/mensais/{mes} */
export function fetchDemonstrativoMensal(mes: string, signal?: AbortSignal): Promise<DemonstrativoMensalApi> {
  return apiGet<DemonstrativoMensalApi>(`${BASE}/${mes}`, { signal });
}
