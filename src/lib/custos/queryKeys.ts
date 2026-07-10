export const CUSTOS_FIXOS_API_QUERY_KEY = ['custos-fixos', 'api'] as const;
export const DESPESAS_VARIAVEIS_API_QUERY_KEY = ['despesas-variaveis', 'api'] as const;
export const CONFIGURACAO_NEGOCIO_API_QUERY_KEY = ['configuracao-negocio', 'api'] as const;

export function despesasVariaveisMesQueryKey(mes: string) {
  return ['despesas-variaveis', 'api', 'mes', mes] as const;
}

export function despesasVariaveisPeriodoQueryKey(dataInicio: string, dataFim: string) {
  return ['despesas-variaveis', 'api', 'periodo', dataInicio, dataFim] as const;
}
