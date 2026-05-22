/** React Query — fichas técnicas (API Java, leitura). */
export const TECHNICAL_SHEETS_API_QUERY_KEY = ['technical-sheets-api'] as const;

/** GET /produtos/{id}/ficha-tecnica — detalhe para edição (Fase 3). */
export const FICHA_TECNICA_DETAIL_QUERY_KEY_PREFIX = ['ficha-tecnica-detail'] as const;

export function fichaTecnicaDetailQueryKey(produtoId: string) {
  return [...FICHA_TECNICA_DETAIL_QUERY_KEY_PREFIX, produtoId] as const;
}

export { FICHAS_TECNICAS_QUERY_KEY } from '@/lib/products/queryKeys';
