import { scopeQueryKey, type TenantId } from '@/lib/auth/tenantScope';

const INSUMOS_API_BASE = ['insumos-api'] as const;

export function insumosApiQueryKey(tenantId: TenantId) {
  return scopeQueryKey(INSUMOS_API_BASE, tenantId);
}
