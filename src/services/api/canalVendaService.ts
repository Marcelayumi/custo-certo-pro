import type {
  CanalVendaApi,
  CanalVendaCreateApi,
  CanalVendaUpdateApi,
} from '@/types/canalVenda';
import { apiDelete, apiGet, apiPost, apiPut } from './apiClient';

const BASE = 'canais-venda';

/** GET /api/v1/canais-venda */
export function fetchCanaisVenda(signal?: AbortSignal): Promise<CanalVendaApi[]> {
  return apiGet<CanalVendaApi[]>(BASE, { signal });
}

/** POST /api/v1/canais-venda */
export function createCanalVenda(body: CanalVendaCreateApi): Promise<CanalVendaApi> {
  return apiPost<CanalVendaApi>(BASE, body);
}

/** PUT /api/v1/canais-venda/{id} */
export function updateCanalVenda(id: string, body: CanalVendaUpdateApi): Promise<CanalVendaApi> {
  return apiPut<CanalVendaApi>(`${BASE}/${id}`, body);
}

/** DELETE /api/v1/canais-venda/{id} */
export function deleteCanalVenda(id: string): Promise<void> {
  return apiDelete(`${BASE}/${id}`);
}
