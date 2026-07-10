import type { CustoFixoApi, CustoFixoCreateApi, CustoFixoUpdateApi } from '@/types/custo';
import { apiDelete, apiGet, apiPost, apiPut } from './apiClient';

const BASE = 'custos-fixos';

export function fetchCustosFixos(signal?: AbortSignal): Promise<CustoFixoApi[]> {
  return apiGet<CustoFixoApi[]>(BASE, { signal });
}

export function fetchCustoFixoById(id: string, signal?: AbortSignal): Promise<CustoFixoApi> {
  return apiGet<CustoFixoApi>(`${BASE}/${id}`, { signal });
}

export function createCustoFixo(body: CustoFixoCreateApi): Promise<CustoFixoApi> {
  return apiPost<CustoFixoApi>(BASE, body);
}

export function updateCustoFixo(id: string, body: CustoFixoUpdateApi): Promise<CustoFixoApi> {
  return apiPut<CustoFixoApi>(`${BASE}/${id}`, body);
}

export function deleteCustoFixo(id: string): Promise<void> {
  return apiDelete(`${BASE}/${id}`);
}
