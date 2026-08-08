/**
 * Cliente HTTP centralizado para o backend CustoCerto (Spring Boot).
 */
import { API_REQUEST_TIMEOUT_MS, buildApiUrl, getApiBaseUrl, logApi, logApiError } from '@/lib/api/config';
import { parseApiErrorBody, type ApiErrorBody } from '@/lib/api/apiError';
import { getAccessToken } from '@/lib/auth/tokenStorage';

export { getApiBaseUrl };

export class ApiHttpError extends Error {
  readonly status: number;
  readonly body?: string;
  readonly apiBody?: ApiErrorBody;
  readonly url?: string;
  readonly isNetworkError: boolean;
  readonly isCorsError: boolean;
  readonly isTimeout: boolean;

  constructor(message: string, status: number, options?: { body?: string; url?: string; isTimeout?: boolean }) {
    super(message);
    this.name = 'ApiHttpError';
    this.status = status;
    this.body = options?.body;
    this.url = options?.url;
    this.apiBody = parseApiErrorBody(options?.body);
    this.isTimeout = options?.isTimeout === true;
    this.isNetworkError = status === 0;
    this.isCorsError =
      status === 0 &&
      typeof message === 'string' &&
      (message.toLowerCase().includes('failed to fetch') || message.toLowerCase().includes('network'));
  }
}

export interface RequestOptions {
  params?: Record<string, string | undefined>;
  signal?: AbortSignal;
  timeoutMs?: number;
}

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

let cachedAccessToken: string | null = null;

async function resolveAuthHeaders(): Promise<Record<string, string>> {
  const token = cachedAccessToken ?? getAccessToken();
  if (!token) {
    throw new ApiHttpError('Sessão não encontrada. Faça login para usar a API.', 401);
  }

  cachedAccessToken = token;
  return { Authorization: `Bearer ${token}` };
}

/** Limpa cache em memória (localStorage é limpo no signOut do AuthProvider). */
export function clearApiAuthCache(): void {
  cachedAccessToken = null;
}

/** Sincroniza token JWT Java após login/cadastro. */
export function syncApiAuthToken(accessToken: string | null | undefined): void {
  cachedAccessToken = accessToken ?? null;
}

async function apiRequest<T>(
  method: HttpMethod,
  path: string,
  options: RequestOptions & { body?: unknown } = {}
): Promise<T> {
  const base = getApiBaseUrl();
  const pathClean = path.startsWith('/') ? path.slice(1) : path;
  const url = buildApiUrl(base, pathClean);

  if (options.params) {
    for (const [key, value] of Object.entries(options.params)) {
      if (value !== undefined && value !== '') {
        url.searchParams.set(key, value);
      }
    }
  }

  const timeoutMs = options.timeoutMs ?? API_REQUEST_TIMEOUT_MS;
  const timeoutController = new AbortController();
  const timeoutId = setTimeout(() => timeoutController.abort(), timeoutMs);

  const combinedSignal = mergeAbortSignals(timeoutController.signal, options.signal);

  const urlStr = url.toString();
  logApi(method, `${urlStr}`);

  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(await resolveAuthHeaders()),
  };
  let bodyPayload: string | undefined;
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    bodyPayload = JSON.stringify(options.body);
  }

  try {
    const res = await fetch(urlStr, {
      method,
      headers,
      body: bodyPayload,
      signal: combinedSignal,
    });

    const text = await res.text();

    if (!res.ok) {
      const err = new ApiHttpError(
        `HTTP ${res.status}: ${res.statusText}`,
        res.status,
        { body: text || undefined, url: urlStr }
      );
      logApiError(method, err);
      throw err;
    }

    if (res.status === 204 || !text) {
      return undefined as T;
    }

    try {
      return JSON.parse(text) as T;
    } catch {
      const err = new ApiHttpError('Resposta não é JSON válido', res.status, { body: text, url: urlStr });
      logApiError(method, err);
      throw err;
    }
  } catch (e) {
    if (e instanceof ApiHttpError) throw e;

    const isAbort = e instanceof DOMException && e.name === 'AbortError';
    if (isAbort && timeoutController.signal.aborted && !options.signal?.aborted) {
      const err = new ApiHttpError('Timeout da requisição', 0, { url: urlStr, isTimeout: true });
      logApiError(method, err);
      throw err;
    }
    if (isAbort) throw e;

    const msg = e instanceof Error ? e.message : String(e);
    const err = new ApiHttpError(msg, 0, { url: urlStr });
    logApiError(method, err);
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}

export function apiGet<T>(path: string, options: RequestOptions = {}): Promise<T> {
  return apiRequest<T>('GET', path, options);
}

export function apiPost<T>(path: string, body: unknown, options: RequestOptions = {}): Promise<T> {
  return apiRequest<T>('POST', path, { ...options, body });
}

export function apiPut<T>(path: string, body: unknown, options: RequestOptions = {}): Promise<T> {
  return apiRequest<T>('PUT', path, { ...options, body });
}

export function apiDelete(path: string, options: RequestOptions = {}): Promise<void> {
  return apiRequest<void>('DELETE', path, options);
}

function isAbortSignal(value: unknown): value is AbortSignal {
  return (
    value != null &&
    typeof value === 'object' &&
    'aborted' in value &&
    typeof (value as AbortSignal).addEventListener === 'function'
  );
}

function mergeAbortSignals(primary: AbortSignal, secondary?: AbortSignal): AbortSignal {
  if (!secondary || !isAbortSignal(secondary)) return primary;
  if (primary.aborted || secondary.aborted) {
    const c = new AbortController();
    c.abort();
    return c.signal;
  }
  const merged = new AbortController();
  const onAbort = () => merged.abort();
  primary.addEventListener('abort', onAbort);
  secondary.addEventListener('abort', onAbort);
  return merged.signal;
}
