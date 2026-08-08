export {
  calcularPrecoCanalSugerido,
  formatarTaxaCanal,
} from '@/lib/precificacao/calcularPrecoCanal';

/** Preço utilizado está abaixo do sugerido atual (ex.: após mudança de taxa). */
export function precoUtilizadoAbaixoDoSugerido(
  precoSugerido: number,
  precoUtilizado: number | null,
): boolean {
  if (precoUtilizado == null || precoUtilizado <= 0) return false;
  return precoUtilizado < precoSugerido - 0.009;
}

/** Margem real aproximada sobre o preço utilizado (lucro / preço). */
export function calcularMargemRealCanal(
  precoUtilizado: number,
  precoBase: number,
  taxaPercentual: number,
  taxaFixa: number,
): number {
  if (precoUtilizado <= 0) return 0;
  const taxas = (precoUtilizado * taxaPercentual) / 100 + taxaFixa;
  const lucro = precoUtilizado - precoBase - taxas;
  return (lucro / precoUtilizado) * 100;
}
