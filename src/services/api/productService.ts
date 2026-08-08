import type {
  ProductApi,
  ProductCreateApi,
  ProductTaxasVendaApi,
  ProductTaxasVendaReplaceApi,
  ProductUpdateApi,
} from '@/types/product';
import { apiDelete, apiGet, apiPost, apiPut } from './apiClient';

const BASE = 'produtos';

/** GET /api/v1/produtos */
export function fetchProducts(signal?: AbortSignal): Promise<ProductApi[]> {
  return apiGet<ProductApi[]>(BASE, { signal });
}

/** GET /api/v1/produtos/{id} */
export function fetchProductById(id: string, signal?: AbortSignal): Promise<ProductApi> {
  return apiGet<ProductApi>(`${BASE}/${id}`, { signal });
}

/** POST /api/v1/produtos */
export function createProduct(body: ProductCreateApi): Promise<ProductApi> {
  return apiPost<ProductApi>(BASE, body);
}

/** PUT /api/v1/produtos/{id} */
export function updateProduct(id: string, body: ProductUpdateApi): Promise<ProductApi> {
  return apiPut<ProductApi>(`${BASE}/${id}`, body);
}

/** DELETE /api/v1/produtos/{id} (soft delete) */
export function deleteProduct(id: string): Promise<void> {
  return apiDelete(`${BASE}/${id}`);
}

/** GET /api/v1/produtos/{id}/taxas-venda */
export function fetchProductTaxasVenda(produtoId: string): Promise<ProductTaxasVendaApi> {
  return apiGet<ProductTaxasVendaApi>(`${BASE}/${produtoId}/taxas-venda`);
}

/** PUT /api/v1/produtos/{id}/taxas-venda */
export function replaceProductTaxasVenda(
  produtoId: string,
  body: ProductTaxasVendaReplaceApi
): Promise<ProductTaxasVendaApi> {
  return apiPut<ProductTaxasVendaApi>(`${BASE}/${produtoId}/taxas-venda`, body);
}

/** GET /api/v1/produtos/{id}/produtos-dependentes — fichas que usam este preparo */
export function fetchProdutosDependentesDePreparo(
  preparoProdutoId: string,
  signal?: AbortSignal,
): Promise<string[]> {
  return apiGet<string[]>(`${BASE}/${preparoProdutoId}/produtos-dependentes`, { signal });
}
