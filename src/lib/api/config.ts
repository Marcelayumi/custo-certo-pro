/** Utilitários da API Java no frontend. */

export function getApiBaseUrl(): string {
  const raw = import.meta.env.VITE_API_BASE_URL;
  const fallback = 'http://localhost:8080/api/v1';
  if (typeof raw === 'string' && raw.trim().length > 0) {
    return raw.trim().replace(/\/$/, '');
  }
  return fallback;
}

/** Monta URL absoluta para fetch — aceita base relativa (/api/v1) ou absoluta. */
export function buildApiUrl(base: string, path: string): URL {
  const pathClean = path.startsWith('/') ? path.slice(1) : path;
  const pathname = `${base.replace(/\/$/, '')}/${pathClean}`;
  if (/^https?:\/\//i.test(pathname)) {
    return new URL(pathname);
  }
  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost';
  const relative = pathname.startsWith('/') ? pathname : `/${pathname}`;
  return new URL(relative, origin);
}

/** Em DEV, timeout menor para não travar a UI ~30s quando o backend está parado. */
export const API_REQUEST_TIMEOUT_MS = import.meta.env.DEV ? 8_000 : 30_000;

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

export function logDashboardStaleHint(reason: string): void {
  if (!import.meta.env.DEV) return;
  logApi('dashboard', `possível stale cache — ${reason}`);
}
