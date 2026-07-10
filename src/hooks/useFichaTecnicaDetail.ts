import { useQuery } from '@tanstack/react-query';
import { logApi } from '@/lib/api/config';
import { fichaTecnicaDetailQueryKey } from '@/lib/fichas/queryKeys';
import { fetchFichaTecnicaByProduto } from '@/services/api/fichaTecnicaService';
import { apiQueryRetry } from '@/hooks/apiQueryRetry';

/** Detalhe da ficha para edição (API Java). */
export function useFichaTecnicaDetail(produtoId: string, enabled: boolean) {
  return useQuery({
    queryKey: fichaTecnicaDetailQueryKey(produtoId),
    queryFn: async ({ signal }) => {
      const detail = await fetchFichaTecnicaByProduto(produtoId, signal);
      if (detail) {
        logApi('ficha-detail', `GET /produtos/${produtoId}/ficha-tecnica — ${detail.itens.length} item(ns)`);
      } else {
        logApi('ficha-detail', `GET /produtos/${produtoId}/ficha-tecnica — sem ficha (404)`);
      }
      return detail;
    },
    enabled: enabled && !!produtoId,
    retry: apiQueryRetry,
    staleTime: 60_000,
  });
}
