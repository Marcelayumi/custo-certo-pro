import type { QueryClient } from '@tanstack/react-query';
import { TECHNICAL_SHEETS_API_QUERY_KEY } from '@/lib/fichas/queryKeys';
import { FICHA_TECNICA_DETAIL_QUERY_KEY_PREFIX } from '@/lib/fichas/queryKeys';
import {
  FICHAS_TECNICAS_QUERY_KEY,
  PRODUCTS_API_QUERY_KEY,
  PRODUCTS_SUPABASE_QUERY_KEY,
} from '@/lib/products/queryKeys';

/** Invalida caches do catálogo após salvar/remover ficha (API ou Supabase). */
export function invalidateFichaCatalogQueries(queryClient: QueryClient, produtoId?: string) {
  queryClient.invalidateQueries({ queryKey: FICHAS_TECNICAS_QUERY_KEY });
  queryClient.invalidateQueries({ queryKey: TECHNICAL_SHEETS_API_QUERY_KEY });
  queryClient.invalidateQueries({ queryKey: PRODUCTS_SUPABASE_QUERY_KEY });
  queryClient.invalidateQueries({ queryKey: PRODUCTS_API_QUERY_KEY });
  if (produtoId) {
    queryClient.invalidateQueries({
      queryKey: [...FICHA_TECNICA_DETAIL_QUERY_KEY_PREFIX, produtoId],
    });
  }
}
