/** Resposta de GET /api/v1/dashboard (alinhada ao backend Java). */
export type TipoProdutoApi = 'PRODUCAO' | 'REVENDA' | 'PREPARO';

export interface DashboardProdutoResumo {
  id: string;
  nome: string;
  tipo: TipoProdutoApi;
  precoVenda: string | number;
  lucroLiquido: string | number;
  margemLiquidaPercentual: string | number;
}

export interface DashboardApiResponse {
  mes: string;
  faturamentoTotal: string | number;
  resultadoOperacional: string | number;
  margemOperacionalPercentual: string | number;
  metaMensal: string | number;
  percentualMeta: string | number;
  faltaParaMeta: string | number;
  projecaoFaturamento: string | number;
  totalCustosFixosEfetivos: string | number;
  totalDespesasVariaveis: string | number;
  quantidadeProdutos: number;
  quantidadeProdutosEmRisco: number;
  margemMediaProdutos: string | number;
  produtosMaisLucrativos: DashboardProdutoResumo[];
  produtosEmRisco: DashboardProdutoResumo[];
  avisos: string[];
}
