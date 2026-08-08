/**
 * Ponte Importação → Precificação: produtos com custo não determinado.
 * Não altera cálculos — apenas sinaliza a jornada da pendência.
 */

const STORAGE_KEY = 'cc:custo-nao-determinado';

export type ItemCustoNaoDeterminadoSessao = {
  id: string;
  nome: string;
  nomeItem?: string;
};

export function salvarCustoNaoDeterminadoSessao(itens: ItemCustoNaoDeterminadoSessao[]): void {
  try {
    if (itens.length === 0) {
      sessionStorage.removeItem(STORAGE_KEY);
      return;
    }
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(itens));
  } catch {
    // ignore quota / private mode
  }
}

export function carregarCustoNaoDeterminadoSessao(): ItemCustoNaoDeterminadoSessao[] {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ItemCustoNaoDeterminadoSessao[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
