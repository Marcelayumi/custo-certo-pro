import type {
  ConfiguracaoNegocioApi,
  ConfiguracaoNegocioUpdateApi,
  CustoFixoApi,
  CustoFixoCreateApi,
  CustoFixoUpdateApi,
  DespesaVariavelApi,
  DespesaVariavelCreateApi,
  DespesaVariavelUpdateApi,
  FormaPagamentoApi,
  TipoLocalNegocioApi,
} from '@/types/custo';
import type { CustoFixo, CustoVariavel } from '@/types';
import {
  categoriaDespesaApiParaLegado,
  categoriaDespesaLegadoParaApi,
  type CategoriaDespesaVariavelLegado,
} from '@/lib/custos/categoriasDespesaVariavel';

export type CustoFixoLegado = CustoFixo & {
  compartilhado?: boolean;
  percentual_negocio?: number;
  version?: number;
};

export type DespesaVariavelLegado = CustoVariavel & {
  forma_pagamento?: string;
  data_lancamento?: string;
  categoria?: CategoriaDespesaVariavelLegado;
  version?: number;
};

export function custoFixoApiParaLegado(api: CustoFixoApi): CustoFixoLegado {
  return {
    id: api.id,
    nome: api.nome,
    valor: Number(api.valorMensal),
    ativo: api.ativo,
    created_at: api.criadoEm,
    updated_at: api.atualizadoEm,
    compartilhado: api.compartilhado,
    percentual_negocio: Number(api.percentualNegocio),
    version: api.version,
  };
}

export function despesaVariavelApiParaLegado(api: DespesaVariavelApi): DespesaVariavelLegado {
  return {
    id: api.id,
    nome: api.descricao,
    tipo: 'fixo',
    valor: Number(api.valor),
    ativo: true,
    created_at: api.criadoEm,
    updated_at: api.atualizadoEm,
    forma_pagamento: api.formaPagamento.toLowerCase(),
    data_lancamento: api.dataCompetencia,
    categoria: api.categoria
      ? categoriaDespesaApiParaLegado(api.categoria)
      : 'outros',
    version: api.version,
  };
}

export function formaPagamentoLegadoParaApi(forma?: string): FormaPagamentoApi {
  switch ((forma ?? 'dinheiro').toLowerCase()) {
    case 'credito':
      return 'CREDITO';
    case 'debito':
      return 'DEBITO';
    case 'pix':
      return 'PIX';
    default:
      return 'DINHEIRO';
  }
}

export function tipoLocalLegadoParaApi(tipo: string): TipoLocalNegocioApi {
  return tipo?.toLowerCase() === 'comercial' ? 'COMERCIAL' : 'CASA';
}

export function tipoLocalApiParaLegado(tipo: TipoLocalNegocioApi): string {
  return tipo === 'COMERCIAL' ? 'comercial' : 'casa';
}

export function buildCustoFixoCreateApi(input: {
  nome: string;
  valor?: number;
  compartilhado?: boolean;
  percentual_negocio?: number;
}): CustoFixoCreateApi {
  return {
    nome: input.nome.trim(),
    valorMensal: input.valor ?? 0,
    compartilhado: input.compartilhado ?? false,
    percentualNegocio: input.percentual_negocio ?? 100,
    ativo: true,
  };
}

export function buildCustoFixoUpdateApi(
  current: CustoFixoApi,
  partial: Partial<CustoFixoLegado>
): CustoFixoUpdateApi {
  const legado = custoFixoApiParaLegado(current);
  return {
    nome: (partial.nome ?? legado.nome).trim(),
    valorMensal: partial.valor ?? legado.valor,
    ativo: partial.ativo ?? legado.ativo,
    compartilhado: partial.compartilhado ?? legado.compartilhado ?? false,
    percentualNegocio: partial.percentual_negocio ?? legado.percentual_negocio ?? 100,
    version: current.version,
  };
}

export function buildDespesaVariavelCreateApi(input: {
  nome: string;
  valor: number;
  forma_pagamento?: string;
  data_lancamento: string;
  categoria: CategoriaDespesaVariavelLegado;
}): DespesaVariavelCreateApi {
  const valor = Number(input.valor);
  return {
    descricao: input.nome.trim(),
    valor: valor > 0 ? valor : 0.01,
    formaPagamento: formaPagamentoLegadoParaApi(input.forma_pagamento),
    dataCompetencia: input.data_lancamento,
    categoria: categoriaDespesaLegadoParaApi(input.categoria),
  };
}

export function buildDespesaVariavelUpdateApi(
  current: DespesaVariavelApi,
  partial: Partial<DespesaVariavelLegado>
): DespesaVariavelUpdateApi {
  const legado = despesaVariavelApiParaLegado(current);
  const valor = partial.valor ?? legado.valor;
  return {
    descricao: (partial.nome ?? legado.nome).trim(),
    valor: valor > 0 ? valor : 0.01,
    formaPagamento: formaPagamentoLegadoParaApi(partial.forma_pagamento ?? legado.forma_pagamento),
    dataCompetencia: partial.data_lancamento ?? legado.data_lancamento ?? current.dataCompetencia,
    categoria: categoriaDespesaLegadoParaApi(partial.categoria ?? legado.categoria ?? 'outros'),
    version: current.version,
  };
}

export function buildConfiguracaoNegocioUpdateApi(
  current: ConfiguracaoNegocioApi,
  partial: Partial<{
    tipo_local: string;
    vendas_mensais: number;
    volumeVendasMensalEstimado: number;
    meta_faturamento_mensal: number;
    salario_producao: number;
    pro_labore: number;
    dias_producao_mes: number;
    horas_producao_dia: number;
    dias_funcionamento_mes: number;
    fator_popular: number;
    fator_medio: number;
    fator_premium: number;
  }>
): ConfiguracaoNegocioUpdateApi {
  return {
    salarioProducao: partial.salario_producao ?? Number(current.salarioProducao),
    proLabore: partial.pro_labore ?? Number(current.proLabore ?? 0),
    diasProducaoMes: partial.dias_producao_mes ?? current.diasProducaoMes,
    horasProducaoDia: partial.horas_producao_dia ?? Number(current.horasProducaoDia),
    tipoLocal: partial.tipo_local
      ? tipoLocalLegadoParaApi(partial.tipo_local)
      : current.tipoLocal,
    diasFuncionamentoMes: partial.dias_funcionamento_mes ?? current.diasFuncionamentoMes,
    metaFaturamentoMensal:
      partial.meta_faturamento_mensal ?? Number(current.metaFaturamentoMensal),
    volumeVendasMensalEstimado:
      partial.volumeVendasMensalEstimado ??
      partial.vendas_mensais ??
      current.volumeVendasMensalEstimado,
    fatorPopular: partial.fator_popular ?? Number(current.fatorPopular),
    fatorMedio: partial.fator_medio ?? Number(current.fatorMedio),
    fatorPremium: partial.fator_premium ?? Number(current.fatorPremium),
    version: current.version,
  };
}
