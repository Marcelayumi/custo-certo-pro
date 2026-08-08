import type { InsumoApi, InsumoCreateApi, InsumoUpdateApi } from '@/types/insumo';
import { apiDelete, apiGet, apiPost, apiPut } from './apiClient';

const INSUMOS_BASE = 'insumos';

/** GET /api/v1/insumos */
export function fetchInsumos(signal?: AbortSignal): Promise<InsumoApi[]> {
  return apiGet<InsumoApi[]>(INSUMOS_BASE, { signal });
}

/** GET /api/v1/insumos/{id} */
export function fetchInsumoById(id: string, signal?: AbortSignal): Promise<InsumoApi> {
  return apiGet<InsumoApi>(`${INSUMOS_BASE}/${id}`, { signal });
}

/** POST /api/v1/insumos */
export function createInsumo(body: InsumoCreateApi): Promise<InsumoApi> {
  return apiPost<InsumoApi>(INSUMOS_BASE, body);
}

/** PUT /api/v1/insumos/{id} */
export function updateInsumo(id: string, body: InsumoUpdateApi): Promise<InsumoApi> {
  return apiPut<InsumoApi>(`${INSUMOS_BASE}/${id}`, body);
}

/** DELETE /api/v1/insumos/{id} (soft delete) */
export function deleteInsumo(id: string): Promise<void> {
  return apiDelete(`${INSUMOS_BASE}/${id}`);
}

/** GET /api/v1/insumos/{id}/produtos-dependentes — produtos cuja ficha usa este insumo */
export function fetchProdutosDependentesDoInsumo(
  insumoId: string,
  signal?: AbortSignal,
): Promise<string[]> {
  return apiGet<string[]>(`${INSUMOS_BASE}/${insumoId}/produtos-dependentes`, { signal });
}
