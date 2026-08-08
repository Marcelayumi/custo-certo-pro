export type FormaPagamentoApi = 'CREDITO' | 'DEBITO' | 'PIX' | 'DINHEIRO';
export type TipoLocalNegocioApi = 'CASA' | 'COMERCIAL';
export type CategoriaDespesaVariavelApi =
  | 'INGREDIENTES'
  | 'EMBALAGENS_DESCARTAVEIS'
  | 'LIMPEZA_HIGIENE'
  | 'OUTROS';

export interface CustoFixoApi {
  id: string;
  nome: string;
  valorMensal: number;
  ativo: boolean;
  compartilhado: boolean;
  percentualNegocio: number;
  version: number;
  criadoEm: string;
  atualizadoEm: string;
}

export interface CustoFixoCreateApi {
  nome: string;
  valorMensal: number;
  compartilhado?: boolean;
  percentualNegocio?: number;
  ativo?: boolean;
}

export interface CustoFixoUpdateApi {
  nome: string;
  valorMensal: number;
  ativo: boolean;
  compartilhado: boolean;
  percentualNegocio: number;
  version?: number;
}

export interface DespesaVariavelApi {
  id: string;
  descricao: string;
  valor: number;
  formaPagamento: FormaPagamentoApi;
  dataCompetencia: string;
  categoria: CategoriaDespesaVariavelApi;
  mesReferencia: string;
  version: number;
  criadoEm: string;
  atualizadoEm: string;
}

export interface DespesaVariavelCreateApi {
  descricao: string;
  valor: number;
  formaPagamento: FormaPagamentoApi;
  dataCompetencia: string;
  categoria: CategoriaDespesaVariavelApi;
}

export interface DespesaVariavelUpdateApi {
  descricao: string;
  valor: number;
  formaPagamento: FormaPagamentoApi;
  dataCompetencia: string;
  categoria: CategoriaDespesaVariavelApi;
  version?: number;
}

export interface ConfiguracaoNegocioApi {
  negocioId: string;
  negocioNome: string;
  /** Valor mensal da mão de obra produtiva — base do custo/hora e custo/minuto. */
  salarioProducao: number;
  /** Retirada mensal dos proprietários — não entra no custo por minuto. */
  proLabore: number;
  diasProducaoMes: number;
  horasProducaoDia: number;
  custoHoraTrabalho: number;
  tipoLocal: TipoLocalNegocioApi;
  diasFuncionamentoMes: number;
  metaFaturamentoMensal: number;
  volumeVendasMensalEstimado: number;
  fatorPopular: number;
  fatorMedio: number;
  fatorPremium: number;
  version: number;
  atualizadoEm: string;
}

export interface ConfiguracaoNegocioUpdateApi {
  salarioProducao: number;
  proLabore: number;
  diasProducaoMes: number;
  horasProducaoDia: number;
  tipoLocal: TipoLocalNegocioApi;
  diasFuncionamentoMes: number;
  metaFaturamentoMensal: number;
  volumeVendasMensalEstimado: number;
  fatorPopular?: number;
  fatorMedio?: number;
  fatorPremium?: number;
  version?: number;
}
