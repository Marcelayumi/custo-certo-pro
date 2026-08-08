import { apiPost } from '@/services/api/apiClient';
import type { BulkDeleteRequest, BulkDeleteResponse } from '@/lib/bulkDelete/tipos';

/** POST /insumos/exclusao-em-lote */
export function bulkDeleteInsumos(body: BulkDeleteRequest): Promise<BulkDeleteResponse> {
  return apiPost<BulkDeleteResponse>('insumos/exclusao-em-lote', body);
}

/** POST /produtos/exclusao-em-lote */
export function bulkDeleteProdutos(body: BulkDeleteRequest): Promise<BulkDeleteResponse> {
  return apiPost<BulkDeleteResponse>('produtos/exclusao-em-lote', body);
}

/** POST /fichas-tecnicas/exclusao-em-lote — IDs = produtoIds com ficha */
export function bulkDeleteFichasTecnicas(body: BulkDeleteRequest): Promise<BulkDeleteResponse> {
  return apiPost<BulkDeleteResponse>('fichas-tecnicas/exclusao-em-lote', body);
}

