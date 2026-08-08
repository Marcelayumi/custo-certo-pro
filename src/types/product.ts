/**
 * Tipos alinhados ao backend Java (ProdutoResponse / requests).
 */
export type ProductTipoApi = 'PRODUCAO' | 'REVENDA' | 'PREPARO';
export type ProductCategoriaApi = 'DOCE' | 'SALGADO';
export type ProductUnidadeRendimentoApi = 'G' | 'ML' | 'UNIDADE';
export type TaxaVendaTipoApi = 'PERCENTUAL_SOBRE_PRECO' | 'VALOR_FIXO';

export interface ProductApi {
  id: string;
  nome: string;
  tipo: ProductTipoApi;
  precoVenda: string | number;
  custoCompra: string | number | null;
  margemLucro: string | number | null;
  rendimento: string | number;
  unidadeRendimento: ProductUnidadeRendimentoApi | null;
  tempoProducaoMinutos: number;
  categoria: ProductCategoriaApi | null;
  incluirCustoFixoPrecificacao: boolean;
  ativo: boolean;
  version: number | null;
  criadoEm: string;
  atualizadoEm: string;
}

export interface ProductCreateApi {
  nome: string;
  tipo: ProductTipoApi;
  precoVenda: number;
  custoCompra?: number | null;
  margemLucro?: number | null;
  rendimento?: number;
  unidadeRendimento?: ProductUnidadeRendimentoApi | null;
  tempoProducaoMinutos?: number;
  categoria?: ProductCategoriaApi | null;
  incluirCustoFixoPrecificacao?: boolean;
}

export interface ProductUpdateApi {
  nome: string;
  tipo: ProductTipoApi;
  precoVenda: number;
  custoCompra?: number | null;
  margemLucro?: number | null;
  rendimento: number;
  unidadeRendimento?: ProductUnidadeRendimentoApi | null;
  tempoProducaoMinutos: number;
  categoria?: ProductCategoriaApi | null;
  ativo: boolean;
  incluirCustoFixoPrecificacao: boolean;
  version?: number | null;
}

export interface ProductTaxasVendaApi {
  produtoId: string;
  taxas: Array<{
    taxaVendaId: string;
    nome: string;
    tipo: TaxaVendaTipoApi;
    valor: string | number;
    ativa: boolean;
  }>;
}

export interface ProductTaxasVendaReplaceApi {
  taxaVendaIds: string[];
}

export interface TaxaVendaApi {
  id: string;
  nome: string;
  tipo: TaxaVendaTipoApi;
  valor: string | number;
  ativa: boolean;
  version: number | null;
  criadoEm: string;
  atualizadoEm: string;
}
