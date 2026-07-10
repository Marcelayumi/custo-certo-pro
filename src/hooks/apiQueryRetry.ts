import { ApiHttpError } from '@/services/api/apiClient';

/** Evita 3 retries padrão do React Query em falhas de API (até ~24s com timeout 8s). */
export function apiQueryRetry(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiHttpError) {
    if (error.status === 401 || error.status === 403 || error.status === 404) return false;
    if (error.isTimeout || error.isNetworkError) return failureCount < 1;
  }
  return failureCount < 1;
}
