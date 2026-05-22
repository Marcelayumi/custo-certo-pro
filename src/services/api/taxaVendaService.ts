import type { TaxaVendaApi } from '@/types/product';
import { apiGet } from './apiClient';

/** GET /api/v1/taxas-venda */
export function fetchTaxasVenda(signal?: AbortSignal): Promise<TaxaVendaApi[]> {
  return apiGet<TaxaVendaApi[]>('taxas-venda', { signal });
}
