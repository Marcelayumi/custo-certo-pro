import { apiGet, apiPut } from './apiClient';

export type MetaMensalApi = {
  mes: string;
  valorMeta: number;
  diasFuncionamento: number;
  definida: boolean;
  version: number | null;
};

export type MetaMensalUpsertApi = {
  valorMeta: number;
  diasFuncionamento: number;
  version?: number | null;
};

const BASE = 'metas/mensal';

export function fetchMetaMensal(
  mes: string,
  options?: AbortSignal | { signal?: AbortSignal },
): Promise<MetaMensalApi> {
  const signal =
    options == null
      ? undefined
      : typeof options === 'object' && 'signal' in options
        ? options.signal
        : (options as AbortSignal);
  return apiGet<MetaMensalApi>(BASE, { signal, params: { mes } });
}

export function upsertMetaMensal(
  mes: string,
  body: MetaMensalUpsertApi,
): Promise<MetaMensalApi> {
  return apiPut<MetaMensalApi>(BASE, body, { params: { mes } });
}
