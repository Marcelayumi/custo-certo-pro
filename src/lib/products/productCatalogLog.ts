import { logApi } from '@/lib/api/config';
import type { ProdutoListItem } from '@/lib/api/productMappers';
import type { ProductsDataSource } from '@/hooks/useProducts';
import type { TechnicalSheetsDataSource } from '@/hooks/useTechnicalSheets';
import type { FichaResumo } from './enrichProdutos';

export type ProductCatalogScope =
  | 'dashboard'
  | 'precificacao'
  | 'ficha-tecnica'
  | 'produtos'
  | string;

export interface ProductCatalogConsistencyInput {
  scope: ProductCatalogScope;
  dataSource: ProductsDataSource;
  fichasDataSource: TechnicalSheetsDataSource;
  fichasFallbackActive?: boolean;
  fichasApiOffline?: boolean;
  produtos: ProdutoListItem[];
  fichas: FichaResumo[];
}

/** Logs de diagnóstico do catálogo (dev: debug; produção: apenas avisos). */
export function logProductCatalogConsistency(input: ProductCatalogConsistencyInput): void {
  const {
    scope,
    dataSource,
    fichasDataSource,
    fichasFallbackActive,
    fichasApiOffline,
    produtos,
    fichas,
  } = input;
  const produtoIds = new Set(produtos.map((p) => p.id));
  const fichaPorProduto = new Map(fichas.map((f) => [f.produto_id, f]));

  const produzidosSemFicha = produtos.filter(
    (p) => p.tipo !== 'revenda' && !fichaPorProduto.has(p.id) && !(p.fichas_tecnicas?.length)
  );
  const fichasOrfas = fichas.filter((f) => !produtoIds.has(f.produto_id));

  const divergenciasNomeApi = fichas
    .filter((f) => produtoIds.has(f.produto_id) && f.produtoNome && fichasDataSource === 'api')
    .map((f) => {
      const cat = produtos.find((p) => p.id === f.produto_id);
      if (!cat || cat.nome === f.produtoNome) return null;
      return { produtoId: f.produto_id, catalogo: cat.nome, fichaApi: f.produtoNome };
    })
    .filter(Boolean);

  const fallbackTxt = fichasFallbackActive ? ' | fallback fichas=Supabase' : '';
  const offlineTxt = fichasApiOffline && !fichasFallbackActive ? ' | fichas API offline' : '';

  logApi(
    'product-catalog',
    `[${scope}] origem produtos=${dataSource} | fichas=${fichasDataSource} | catálogo=${produtos.length} | fichas=${fichas.length}${fallbackTxt}${offlineTxt}`
  );

  if (produzidosSemFicha.length > 0) {
    const amostra = produzidosSemFicha.slice(0, 5).map((p) => `${p.nome} (${p.id})`);
    logApi(
      'product-catalog',
      `[${scope}] produto(s) produzido(s) sem ficha técnica: ${produzidosSemFicha.length}`,
      amostra
    );
  }

  if (fichasOrfas.length > 0) {
    const amostra = fichasOrfas.slice(0, 5).map((f) => `ficha ${f.id} → produto_id ${f.produto_id}`);
    console.warn(
      `[CustoCerto product-catalog:${scope}] Ficha(s) sem produto no catálogo atual:`,
      amostra,
      fichasOrfas.length > 5 ? `… +${fichasOrfas.length - 5}` : ''
    );
  }

  if (dataSource === 'api' && fichasDataSource === 'supabase' && fichasOrfas.length > 0) {
    console.warn(
      `[CustoCerto product-catalog:${scope}] Possível divergência de IDs: fichas Supabase com produto_id ausente no catálogo API.`
    );
  }

  if (dataSource === 'api' && fichasDataSource === 'api' && fichasOrfas.length > 0) {
    console.warn(
      `[CustoCerto product-catalog:${scope}] Fichas API órfãs em relação ao catálogo de produtos — verifique migração de dados.`
    );
  }

  if (import.meta.env.DEV && divergenciasNomeApi.length > 0) {
    logApi(
      'product-catalog',
      `[${scope}] nome produto divergente (API ficha vs catálogo)`,
      divergenciasNomeApi.slice(0, 3)
    );
  }
}
