import { scopeQueryKey, type TenantId } from '@/lib/auth/tenantScope';

const TAXAS_VENDA_API_BASE = ['taxas-venda-api'] as const;

export function taxasVendaApiQueryKey(tenantId: TenantId, scope: 'catalogo' | 'todas' = 'catalogo') {
  return [...scopeQueryKey(TAXAS_VENDA_API_BASE, tenantId), scope] as const;
}
