import type { ConfiguracaoNegocioApi, ConfiguracaoNegocioUpdateApi } from '@/types/custo';
import { apiGet, apiPut } from './apiClient';

const BASE = 'configuracao-negocio';

/** Aceita AbortSignal direto ou o contexto do React Query (`{ signal }`). */
export function fetchConfiguracaoNegocio(
  options?: AbortSignal | { signal?: AbortSignal },
): Promise<ConfiguracaoNegocioApi> {
  const signal =
    options == null
      ? undefined
      : typeof options === 'object' && 'signal' in options
        ? options.signal
        : (options as AbortSignal);
  return apiGet<ConfiguracaoNegocioApi>(BASE, { signal });
}

export function updateConfiguracaoNegocio(body: ConfiguracaoNegocioUpdateApi): Promise<ConfiguracaoNegocioApi> {
  return apiPut<ConfiguracaoNegocioApi>(BASE, body);
}
