import { useQuery } from '@tanstack/react-query';
import { getApiErrorMessage } from '@/lib/api/apiError';
import { shouldLoadFichaDetailFromApi, logApi } from '@/lib/api/config';
import { fichaTecnicaDetailQueryKey } from '@/lib/fichas/queryKeys';
import { fetchFichaTecnicaByProduto } from '@/services/api/fichaTecnicaService';

/** Detalhe da ficha para edição (API Java). */
export function useFichaTecnicaDetail(produtoId: string, enabled: boolean) {
  const apiLoad = shouldLoadFichaDetailFromApi();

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
    enabled: apiLoad && enabled && !!produtoId,
    retry: 1,
  });
}

export function useFichaDetailErrorMessage(error: unknown): string | null {
  return error ? getApiErrorMessage(error) : null;
}
