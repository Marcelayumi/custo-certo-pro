/**
 * Espelha a fórmula do backend: (Preço Base + Taxa fixa) / (1 - Taxa percentual).
 * Usado apenas para pré-visualização na interface.
 */
export function calcularPrecoCanalSugerido(
  precoBase: number,
  taxaPercentual: number,
  taxaFixa: number,
): number {
  if (precoBase < 0 || taxaPercentual < 0 || taxaPercentual >= 100 || taxaFixa < 0) {
    return precoBase;
  }
  if (taxaPercentual === 0 && taxaFixa === 0) {
    return precoBase;
  }
  const numerador = precoBase + taxaFixa;
  const divisor = 1 - taxaPercentual / 100;
  if (divisor <= 0) return precoBase;
  return Math.round((numerador / divisor) * 10000) / 10000;
}

export function formatarTaxaCanal(taxaPercentual: number, taxaFixa: number): string {
  const partes: string[] = [];
  if (taxaPercentual > 0) {
    partes.push(`${taxaPercentual.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`);
  }
  if (taxaFixa > 0) {
    partes.push(`+ R$ ${taxaFixa.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
  }
  return partes.length > 0 ? partes.join(' ') : 'Sem taxa';
}
