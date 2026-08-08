import { ApiHttpError } from './apiClient';
import { apiDelete, apiGet, apiPut } from './apiClient';
import type {
  FichaTecnicaDetailApi,
  FichaTecnicaListItemApi,
  FichaTecnicaUpsertApi,
} from '@/types/fichaTecnica';

const FICHAS_LIST_BASE = 'fichas-tecnicas';

function fichaPath(produtoId: string): string {
  return `produtos/${produtoId}/ficha-tecnica`;
}

/** GET /api/v1/fichas-tecnicas — listagem resumo (Fase 2 read path). */
export function fetchFichasTecnicasResumo(signal?: AbortSignal): Promise<FichaTecnicaListItemApi[]> {
  return apiGet<FichaTecnicaListItemApi[]>(FICHAS_LIST_BASE, { signal });
}

/** GET /api/v1/produtos/{id}/ficha-tecnica — detalhe para edição. Retorna null se 404. */
export async function fetchFichaTecnicaByProduto(
  produtoId: string,
  signal?: AbortSignal
): Promise<FichaTecnicaDetailApi | null> {
  try {
    return await apiGet<FichaTecnicaDetailApi>(fichaPath(produtoId), { signal });
  } catch (e) {
    if (e instanceof ApiHttpError && e.status === 404) {
      return null;
    }
    throw e;
  }
}

/** PUT /api/v1/produtos/{id}/ficha-tecnica — criar ou substituir (nova revisão). */
export function saveFichaTecnicaApi(
  produtoId: string,
  body: FichaTecnicaUpsertApi
): Promise<FichaTecnicaDetailApi> {
  return apiPut<FichaTecnicaDetailApi>(fichaPath(produtoId), body);
}

/** DELETE /api/v1/produtos/{id}/ficha-tecnica — remover ficha e revisões. */
export function deleteFichaTecnicaApi(produtoId: string): Promise<void> {
  return apiDelete(fichaPath(produtoId));
}
