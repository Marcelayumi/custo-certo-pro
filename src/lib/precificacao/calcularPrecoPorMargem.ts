/** Alinha precisão monetária com o backend (4 casas decimais). */
export function arredondarValorMonetario(valor: number): number {
  return Math.round(valor * 10000) / 10000;
}

/**
 * Preço a partir da margem líquida desejada — mesma regra de {@code precoSugerido} em Precificacao.tsx:
 * (custoBase + taxasFixas) / (1 - margem%/100 - taxasPercentuais%/100)
 */
export function calcularPrecoPorMargemLiquida(
  custoBasePrecificacao: number,
  taxasPercentuais: number,
  taxasFixas: number,
  margemLiquidaPercentual: number,
): number {
  if (custoBasePrecificacao <= 0) return 0;
  if (margemLiquidaPercentual < 0 || margemLiquidaPercentual >= 100) return 0;

  const divisor = 1 - margemLiquidaPercentual / 100 - taxasPercentuais / 100;
  if (divisor <= 0) return 0;

  const preco = (custoBasePrecificacao + taxasFixas) / divisor;
  return arredondarValorMonetario(preco);
}

export function margemLiquidaValida(margem: number): boolean {
  return margem >= 0 && margem < 100;
}

export function calcularMargemLiquidaDePreco(
  preco: number,
  custoBasePrecificacao: number,
  taxasPercentuais: number,
  taxasFixas: number,
): number {
  if (preco <= 0) return 0;
  const valorTaxasPercentuais = (preco * taxasPercentuais) / 100;
  const totalTaxas = valorTaxasPercentuais + taxasFixas;
  const lucroLiquido = preco - custoBasePrecificacao - totalTaxas;
  return (lucroLiquido / preco) * 100;
}
