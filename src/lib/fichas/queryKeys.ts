import { scopeQueryKey, type TenantId } from '@/lib/auth/tenantScope';

const TECHNICAL_SHEETS_API_BASE = ['technical-sheets-api'] as const;
const FICHA_TECNICA_DETAIL_BASE = ['ficha-tecnica-detail'] as const;

export function technicalSheetsApiQueryKey(tenantId: TenantId) {
  return scopeQueryKey(TECHNICAL_SHEETS_API_BASE, tenantId);
}

export function fichaTecnicaDetailQueryKey(tenantId: TenantId, produtoId: string) {
  return [...scopeQueryKey(FICHA_TECNICA_DETAIL_BASE, tenantId), produtoId] as const;
}
