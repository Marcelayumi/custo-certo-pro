export { apiGet, apiPost, apiPut, apiDelete, ApiHttpError, getApiBaseUrl } from './apiClient';
export { fetchDashboard } from './dashboardService';
export {
  fetchProducts,
  fetchProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  fetchProductTaxasVenda,
  replaceProductTaxasVenda,
} from './productService';
export { fetchTaxasVenda } from './taxaVendaService';
export {
  fetchCanaisVenda,
  createCanalVenda,
  updateCanalVenda,
  deleteCanalVenda,
} from './canalVendaService';
export {
  fetchProdutoPrecosCanal,
  salvarProdutoPrecoCanal,
} from './produtoPrecoCanalService';
export {
  fetchInsumos,
  fetchInsumoById,
  createInsumo,
  updateInsumo,
  deleteInsumo,
} from './insumoService';
export { fetchFichasTecnicasResumo } from './fichaTecnicaService';
export {
  fetchCustosFixos,
  fetchCustoFixoById,
  createCustoFixo,
  updateCustoFixo,
  deleteCustoFixo,
} from './custoFixoService';
export {
  fetchDespesasVariaveis,
  fetchDespesasVariaveisPorMes,
  fetchDespesasVariaveisPorPeriodo,
  fetchDespesaVariavelById,
  createDespesaVariavel,
  updateDespesaVariavel,
  deleteDespesaVariavel,
} from './despesaVariavelService';
export {
  fetchConfiguracaoNegocio,
  updateConfiguracaoNegocio,
} from './configuracaoNegocioService';
export {
  fetchMetaMensal,
  upsertMetaMensal,
} from './metaMensalService';
export {
  fetchFaturamentoMes,
  fetchFaturamentoDia,
  upsertFaturamentoDia,
  deleteFaturamentoDia,
} from './faturamentoService';
export { fetchDemonstrativoMensal } from './relatorioService';
