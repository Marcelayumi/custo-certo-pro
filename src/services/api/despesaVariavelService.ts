import type {
  DespesaVariavelApi,
  DespesaVariavelCreateApi,
  DespesaVariavelUpdateApi,
} from '@/types/custo';
import { apiDelete, apiGet, apiPost, apiPut } from './apiClient';

const BASE = 'despesas-variaveis';

/** Listagem ampla para a tela de Custos (todos os lançamentos do tenant). */
const LISTAGEM_INICIO = '2020-01-01';
const LISTAGEM_FIM = '2099-12-31';

export function fetchDespesasVariaveis(signal?: AbortSignal): Promise<DespesaVariavelApi[]> {
  return apiGet<DespesaVariavelApi[]>(BASE, {
    signal,
    params: { dataInicio: LISTAGEM_INICIO, dataFim: LISTAGEM_FIM },
  });
}

export function fetchDespesasVariaveisPorMes(mes: string, signal?: AbortSignal): Promise<DespesaVariavelApi[]> {
  return apiGet<DespesaVariavelApi[]>(BASE, {
    signal,
    params: { mes },
  });
}

export function fetchDespesasVariaveisPorPeriodo(
  dataInicio: string,
  dataFim: string,
  signal?: AbortSignal
): Promise<DespesaVariavelApi[]> {
  return apiGet<DespesaVariavelApi[]>(BASE, {
    signal,
    params: { dataInicio, dataFim },
  });
}

export function fetchDespesaVariavelById(id: string, signal?: AbortSignal): Promise<DespesaVariavelApi> {
  return apiGet<DespesaVariavelApi>(`${BASE}/${id}`, { signal });
}

export function createDespesaVariavel(body: DespesaVariavelCreateApi): Promise<DespesaVariavelApi> {
  return apiPost<DespesaVariavelApi>(BASE, body);
}

export function updateDespesaVariavel(id: string, body: DespesaVariavelUpdateApi): Promise<DespesaVariavelApi> {
  return apiPut<DespesaVariavelApi>(`${BASE}/${id}`, body);
}

export function deleteDespesaVariavel(id: string): Promise<void> {
  return apiDelete(`${BASE}/${id}`);
}
