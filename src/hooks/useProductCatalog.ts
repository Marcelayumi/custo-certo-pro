/**
 * Catálogo unificado: produtos (API/Supabase) + fichas (API/Supabase) + logs de consistência.
 */
import { useEffect, useMemo, useRef } from 'react';
import { enrichProdutosComFichas } from '@/lib/products/enrichProdutos';
import {
  logProductCatalogConsistency,
  type ProductCatalogScope,
} from '@/lib/products/productCatalogLog';
import {
  useTechnicalSheets,
  type TechnicalSheetsDataSource,
} from '@/hooks/useTechnicalSheets';
import { useProducts, type ProductsDataSource } from '@/hooks/useProducts';

export type { ProductsDataSource, TechnicalSheetsDataSource };

export function useProductCatalog(scope: ProductCatalogScope) {
  const products = useProducts();
  const sheets = useTechnicalSheets();

  const fichasResumo = sheets.fichasResumo;
  const fichas = sheets.fichasLegado;

  const produtos = useMemo(
    () => enrichProdutosComFichas(products.produtos, fichasResumo),
    [products.produtos, fichasResumo]
  );

  const lastLogKey = useRef<string>('');
  useEffect(() => {
    if (products.isLoading || sheets.isLoading) return;
    const key = `${scope}:${products.dataSource}:${sheets.dataSource}:${sheets.fichasFallbackActive}:${produtos.length}:${fichasResumo.length}`;
    if (lastLogKey.current === key) return;
    lastLogKey.current = key;
    logProductCatalogConsistency({
      scope,
      dataSource: products.dataSource,
      fichasDataSource: sheets.dataSource,
      fichasFallbackActive: sheets.fichasFallbackActive,
      fichasApiOffline: sheets.isOffline,
      produtos,
      fichas: fichasResumo,
    });
  }, [
    scope,
    products.dataSource,
    products.isLoading,
    sheets.isLoading,
    sheets.dataSource,
    sheets.fichasFallbackActive,
    sheets.isOffline,
    produtos,
    fichasResumo,
  ]);

  const isLoading = products.isLoading || sheets.isLoading;

  return {
    produtos,
    fichas,
    fichasResumo,
    fichasDataSource: sheets.dataSource,
    fichasFallbackActive: sheets.fichasFallbackActive,
    fichasApiOffline: sheets.isOffline,
    isLoading,
    loadingProdutos: products.isLoading,
    loadingFichas: sheets.isLoading,
    dataSource: products.dataSource,
    errorMessage: products.errorMessage,
    isOffline: products.isOffline,
    refetch: products.refetch,
    isFetching: products.isFetching,
    fichasError: sheets.error,
    fichasErrorMessage: sheets.errorMessage,
    refetchFichas: sheets.refetch,
    /** Mutations do catálogo de produtos (quando necessário). */
    adicionar: products.adicionar,
    atualizar: products.atualizar,
    remover: products.remover,
    adicionarAsync: products.adicionarAsync,
    atualizarAsync: products.atualizarAsync,
    removerAsync: products.removerAsync,
    adicionando: products.adicionando,
    atualizando: products.atualizando,
    removendo: products.removendo,
  };
}
