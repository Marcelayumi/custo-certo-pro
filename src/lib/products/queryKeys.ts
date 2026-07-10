import { scopeQueryKey, type TenantId } from '@/lib/auth/tenantScope';

const PRODUCTS_API_BASE = ['products-api'] as const;

export function productsApiQueryKey(tenantId: TenantId) {
  return scopeQueryKey(PRODUCTS_API_BASE, tenantId);
}
