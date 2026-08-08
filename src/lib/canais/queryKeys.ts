import { scopeQueryKey, type TenantId } from '@/lib/auth/tenantScope';

const CANAIS_VENDA_API_BASE = ['canais-venda-api'] as const;
const PRODUTO_PRECOS_CANAL_BASE = ['produto-precos-canal'] as const;

export function canaisVendaApiQueryKey(tenantId: TenantId) {
  return scopeQueryKey(CANAIS_VENDA_API_BASE, tenantId);
}

export function produtoPrecosCanalQueryKey(
  tenantId: TenantId,
  produtoId: string,
  precoBase: number,
) {
  return [...scopeQueryKey(PRODUTO_PRECOS_CANAL_BASE, tenantId), produtoId, precoBase] as const;
}

/** Invalida todas as consultas de preços por canal de um produto (qualquer preço base). */
export function produtoPrecosCanalPorProdutoQueryKey(tenantId: TenantId, produtoId: string) {
  return [...scopeQueryKey(PRODUTO_PRECOS_CANAL_BASE, tenantId), produtoId] as const;
}
