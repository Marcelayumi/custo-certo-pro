/**
 * Catálogo unificado: produtos + fichas técnicas (API Java).
 */
import { useEffect, useMemo, useRef } from 'react';
import { enrichProdutosComFichas } from '@/lib/products/enrichProdutos';
import {
  logProductCatalogConsistency,
  type ProductCatalogScope,
} from '@/lib/products/productCatalogLog';
import { useTechnicalSheets } from '@/hooks/useTechnicalSheets';
import { useProducts } from '@/hooks/useProducts';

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
    const key = `${scope}:${produtos.length}:${fichasResumo.length}`;
    if (lastLogKey.current === key) return;
    lastLogKey.current = key;
    logProductCatalogConsistency({
      scope,
      produtos,
      fichas: fichasResumo,
      fichasApiOffline: sheets.isOffline,
    });
  }, [
    scope,
    products.isLoading,
    sheets.isLoading,
    sheets.isOffline,
    produtos,
    fichasResumo,
  ]);

  const isLoading = products.isLoading || sheets.isLoading;

  return {
    produtos,
    fichas,
    fichasResumo,
    isLoading,
    loadingProdutos: products.isLoading,
    loadingFichas: sheets.isLoading,
    errorMessage: products.errorMessage,
    isOffline: products.isOffline,
    refetch: products.refetch,
    isFetching: products.isFetching,
    fichasError: sheets.error,
    fichasErrorMessage: sheets.errorMessage,
    refetchFichas: sheets.refetch,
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
