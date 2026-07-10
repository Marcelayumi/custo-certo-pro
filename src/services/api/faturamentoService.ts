import type { FaturamentoDiarioApi, FaturamentoDiarioUpsertApi, FaturamentoMesApi } from '@/types/faturamento';
import { apiDelete, apiGet, apiPut } from './apiClient';

const BASE = 'faturamento/diario';

export function fetchFaturamentoMes(mes: string, signal?: AbortSignal): Promise<FaturamentoMesApi> {
  return apiGet<FaturamentoMesApi>(BASE, { signal, params: { mes } });
}

export function fetchFaturamentoDia(data: string, signal?: AbortSignal): Promise<FaturamentoDiarioApi> {
  return apiGet<FaturamentoDiarioApi>(`${BASE}/${data}`, { signal });
}

export function upsertFaturamentoDia(
  data: string,
  body: FaturamentoDiarioUpsertApi
): Promise<FaturamentoDiarioApi> {
  return apiPut<FaturamentoDiarioApi>(`${BASE}/${data}`, body);
}

export function deleteFaturamentoDia(data: string): Promise<void> {
  return apiDelete(`${BASE}/${data}`);
}
