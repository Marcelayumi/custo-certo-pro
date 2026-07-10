import { scopeQueryKey, type TenantId } from '@/lib/auth/tenantScope';

const CUSTOS_FIXOS_API_BASE = ['custos-fixos', 'api'] as const;
const DESPESAS_VARIAVEIS_API_BASE = ['despesas-variaveis', 'api'] as const;
const CONFIGURACAO_NEGOCIO_API_BASE = ['configuracao-negocio', 'api'] as const;

export function custosFixosApiQueryKey(tenantId: TenantId) {
  return scopeQueryKey(CUSTOS_FIXOS_API_BASE, tenantId);
}

export function despesasVariaveisApiQueryKey(tenantId: TenantId) {
  return scopeQueryKey(DESPESAS_VARIAVEIS_API_BASE, tenantId);
}

export function configuracaoNegocioApiQueryKey(tenantId: TenantId) {
  return scopeQueryKey(CONFIGURACAO_NEGOCIO_API_BASE, tenantId);
}

export function despesasVariaveisMesQueryKey(tenantId: TenantId, mes: string) {
  return [...scopeQueryKey(DESPESAS_VARIAVEIS_API_BASE, tenantId), 'mes', mes] as const;
}

export function despesasVariaveisPeriodoQueryKey(
  tenantId: TenantId,
  dataInicio: string,
  dataFim: string,
) {
  return [
    ...scopeQueryKey(DESPESAS_VARIAVEIS_API_BASE, tenantId),
    'periodo',
    dataInicio,
    dataFim,
  ] as const;
}
