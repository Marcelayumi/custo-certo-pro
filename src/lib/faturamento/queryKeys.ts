export const FATURAMENTO_MES_QUERY_KEY = ['faturamento-diario', 'api'] as const;

export function faturamentoMesQueryKey(mes: string) {
  return [...FATURAMENTO_MES_QUERY_KEY, mes] as const;
}
