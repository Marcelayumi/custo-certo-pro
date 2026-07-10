import type { ConfiguracaoNegocioApi, ConfiguracaoNegocioUpdateApi } from '@/types/custo';
import { apiGet, apiPut } from './apiClient';

const BASE = 'configuracao-negocio';

export function fetchConfiguracaoNegocio(signal?: AbortSignal): Promise<ConfiguracaoNegocioApi> {
  return apiGet<ConfiguracaoNegocioApi>(BASE, { signal });
}

export function updateConfiguracaoNegocio(body: ConfiguracaoNegocioUpdateApi): Promise<ConfiguracaoNegocioApi> {
  return apiPut<ConfiguracaoNegocioApi>(BASE, body);
}
