import { scopeQueryKey, type TenantId } from '@/lib/auth/tenantScope';

const FATURAMENTO_MES_BASE = ['faturamento-diario', 'api'] as const;
const MESES_COM_DADOS_BASE = ['meses-com-dados'] as const;
const META_MENSAL_BASE = ['meta-mensal', 'api'] as const;

export function faturamentoMesQueryKey(tenantId: TenantId, mes: string) {
  return [...scopeQueryKey(FATURAMENTO_MES_BASE, tenantId), mes] as const;
}

export function mesesComDadosQueryKey(tenantId: TenantId) {
  return scopeQueryKey(MESES_COM_DADOS_BASE, tenantId);
}

export function metaMensalQueryKey(tenantId: TenantId, mes: string) {
  return [...scopeQueryKey(META_MENSAL_BASE, tenantId), mes] as const;
}
