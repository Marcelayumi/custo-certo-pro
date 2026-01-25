export function formatarMoeda(valor: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(valor);
}

export function formatarPorcentagem(valor: number): string {
  return `${valor.toFixed(1)}%`;
}

export function formatarNumero(valor: number, decimais: number = 2): string {
  return valor.toFixed(decimais).replace('.', ',');
}

export function parseMoeda(valor: string): number {
  const limpo = valor.replace(/[^\d,.-]/g, '').replace(',', '.');
  return parseFloat(limpo) || 0;
}

export function gerarId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

export function calcularCustoUnitario(custoCompra: number, quantidadeComprada: number): number {
  if (quantidadeComprada === 0) return 0;
  return custoCompra / quantidadeComprada;
}

export function getUnidadeLabel(unidade: string): string {
  const labels: Record<string, string> = {
    kg: 'Quilograma (kg)',
    g: 'Grama (g)',
    ml: 'Mililitro (ml)',
    l: 'Litro (l)',
    unidade: 'Unidade',
  };
  return labels[unidade] || unidade;
}

export function getUnidadeAbreviada(unidade: string): string {
  const abrev: Record<string, string> = {
    kg: 'kg',
    g: 'g',
    ml: 'ml',
    l: 'l',
    unidade: 'un',
  };
  return abrev[unidade] || unidade;
}
