import { scopeQueryKey, type TenantId } from '@/lib/auth/tenantScope';

const RELATORIO_TODOS_MESES_BASE = ['relatorio-todos-meses', 'api'] as const;

export function relatorioTodosMesesQueryKey(tenantId: TenantId) {
  return scopeQueryKey(RELATORIO_TODOS_MESES_BASE, tenantId);
}
