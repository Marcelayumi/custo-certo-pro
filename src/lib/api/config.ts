/** Flags e utilitários da migração gradual frontend → backend Java. */

export function getApiBaseUrl(): string {
  const raw = import.meta.env.VITE_API_BASE_URL;
  const fallback = 'http://localhost:8080/api/v1';
  if (typeof raw === 'string' && raw.trim().length > 0) {
    return raw.trim().replace(/\/$/, '');
  }
  return fallback;
}

export function isApiProductsEnabled(): boolean {
  return import.meta.env.VITE_USE_API_PRODUCTS === 'true';
}

export function isApiInsumosEnabled(): boolean {
  return import.meta.env.VITE_USE_API_INSUMOS === 'true';
}

/** true = leitura de fichas técnicas via GET /fichas-tecnicas (Fase 2). */
export function isApiFichasEnabled(): boolean {
  return import.meta.env.VITE_USE_API_FICHAS === 'true';
}

/**
 * true = gravação via PUT /produtos/{id}/ficha-tecnica (Fase 3).
 * false = save Supabase legado.
 * Recomendado com VITE_USE_API_INSUMOS=true e VITE_USE_API_FICHAS=true.
 */
export function isApiFichaWriteEnabled(): boolean {
  return import.meta.env.VITE_USE_API_FICHA_WRITE === 'true';
}

/** Carregar composição da ficha via API (detalhe), não Supabase. */
export function shouldLoadFichaDetailFromApi(): boolean {
  return isApiFichasEnabled() || isApiFichaWriteEnabled();
}

export const API_REQUEST_TIMEOUT_MS = 30_000;

export function logApi(scope: string, message: string, detail?: unknown): void {
  if (!import.meta.env.DEV) return;
  if (detail !== undefined) {
    console.debug(`[CustoCerto API:${scope}]`, message, detail);
  } else {
    console.debug(`[CustoCerto API:${scope}]`, message);
  }
}

export function logApiError(scope: string, error: unknown): void {
  console.error(`[CustoCerto API:${scope}]`, error);
}
