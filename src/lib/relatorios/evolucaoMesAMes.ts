import type { RelatorioMensalItem } from '@/types/relatorio';

/** Item da evolução — extensível para gráficos e comparativos futuros. */
export type EvolucaoMesAMesItem = RelatorioMensalItem;

export type EvolucaoMesAMesConfig = {
  limiteMeses?: number;
  mesSelecionadoKey?: string;
};

/**
 * Prepara dados da seção "Evolução mês a mês".
 * Hoje lista os meses disponíveis; futuramente pode filtrar, agregar tendências, etc.
 */
export function prepararEvolucaoMesAMes(
  itens: EvolucaoMesAMesItem[],
  config: EvolucaoMesAMesConfig = {},
): EvolucaoMesAMesItem[] {
  const limite = config.limiteMeses ?? 12;
  const ordenados = [...itens].sort((a, b) => b.mesKey.localeCompare(a.mesKey));
  return ordenados.slice(0, limite);
}

/** Hook futuro: destacar o mês selecionado na lista. */
export function isMesSelecionadoEvolucao(item: EvolucaoMesAMesItem, mesSelecionadoKey?: string): boolean {
  if (!mesSelecionadoKey) return false;
  return item.mesKey === mesSelecionadoKey;
}
