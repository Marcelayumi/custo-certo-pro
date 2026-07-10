import type { QueryClient } from '@tanstack/react-query';
import { TECHNICAL_SHEETS_API_QUERY_KEY } from '@/lib/fichas/queryKeys';
import { FICHA_TECNICA_DETAIL_QUERY_KEY_PREFIX } from '@/lib/fichas/queryKeys';
import { PRODUCTS_API_QUERY_KEY } from '@/lib/products/queryKeys';

/** Invalida caches do catálogo após salvar/remover ficha. */
export function invalidateFichaCatalogQueries(queryClient: QueryClient, produtoId?: string) {
  queryClient.invalidateQueries({ queryKey: TECHNICAL_SHEETS_API_QUERY_KEY });
  queryClient.invalidateQueries({ queryKey: PRODUCTS_API_QUERY_KEY });
  if (produtoId) {
    queryClient.invalidateQueries({
      queryKey: [...FICHA_TECNICA_DETAIL_QUERY_KEY_PREFIX, produtoId],
    });
  }
}
