export function formatarMoeda(valor: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(valor);
}

// Formatar custo unitário com precisão (4-5 casas decimais, sem arredondar para cima)
export function formatarCustoUnitario(valor: number): string {
  if (valor === 0) return 'R$ 0,00000';
  
  // Determinar casas decimais necessárias (máximo 5)
  const absValor = Math.abs(valor);
  let decimais = 2;
  
  if (absValor < 0.01) decimais = 5;
  else if (absValor < 0.1) decimais = 4;
  else if (absValor < 1) decimais = 3;
  
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: decimais,
    maximumFractionDigits: decimais,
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

/**
 * Formata nome para exibição: trim + primeira letra maiúscula de cada palavra.
 * Não altera o dado salvo; use apenas na interface para exibir de forma consistente.
 * Ex.: "acai" → "Acai", "AMENDOIM" → "Amendoim"
 */
export function formatarNomeExibicao(nome: string): string {
  if (!nome || typeof nome !== 'string') return '';
  const trimmed = nome.trim().replace(/\s+/g, ' ');
  if (!trimmed) return '';
  return trimmed
    .split(' ')
    .map((parte) => {
      if (!parte) return parte;
      if (parte.startsWith('(')) {
        const dentro = parte.slice(1);
        return dentro ? '(' + dentro.charAt(0).toUpperCase() + dentro.slice(1).toLowerCase() : parte;
      }
      return parte.charAt(0).toUpperCase() + parte.slice(1).toLowerCase();
    })
    .join(' ');
}

export function calcularCustoUnitario(custoEmbalagem: number, quantidadeEmbalagem: number): number {
  if (quantidadeEmbalagem === 0) return 0;
  return custoEmbalagem / quantidadeEmbalagem;
}

export function getUnidadeLabel(unidade: string): string {
  const labels: Record<string, string> = {
    g: 'Grama (g)',
    ml: 'Mililitro (ml)',
    unidade: 'Unidade',
    kg: 'Quilograma (kg)',
    l: 'Litro (l)',
  };
  return labels[unidade] || unidade;
}

export function getUnidadeAbreviada(unidade: string): string {
  const abrev: Record<string, string> = {
    g: 'g',
    ml: 'ml',
    unidade: 'un',
    kg: 'kg',
    l: 'l',
  };
  return abrev[unidade] || unidade;
}

export function getTipoProdutoLabel(tipo: string): string {
  const labels: Record<string, string> = {
    unitario: 'Produzido unitário',
    receita: 'Produzido por receita',
    revenda: 'Comprado para revenda',
  };
  return labels[tipo] || tipo;
}

export function arredondarPreco(valor: number): number {
  // Arredonda para preços psicológicos
  const precosPsicologicos = [4.90, 5.90, 6.90, 7.90, 8.90, 9.90, 10.90, 11.90, 12.90, 13.90, 14.90, 15.90, 16.90, 17.90, 18.90, 19.90, 21.90, 22.90, 24.90, 26.90, 27.90, 29.90, 32.90, 34.90, 37.90, 39.90, 42.90, 44.90, 47.90, 49.90];
  
  // Encontrar o preço psicológico mais próximo
  let melhorPreco = precosPsicologicos[0];
  let menorDiferenca = Math.abs(valor - melhorPreco);
  
  for (const preco of precosPsicologicos) {
    const diferenca = Math.abs(valor - preco);
    if (diferenca < menorDiferenca) {
      menorDiferenca = diferenca;
      melhorPreco = preco;
    }
  }
  
  // Se o valor for maior que o maior preço psicológico, ajustar para .90
  if (valor > precosPsicologicos[precosPsicologicos.length - 1]) {
    const base = Math.floor(valor);
    return base + 0.90;
  }
  
  return melhorPreco;
}

export function calcularPrecoMinimo(
  custoProducao: number,
  taxasPercentuais: number,
  custoFixoPorUnidade: number,
  custosFixosValor: number
): number {
  // Preço mínimo = (Custo + CustoFixo) / (1 - Taxas%)
  if (taxasPercentuais >= 100) return 0;
  return (custoProducao + custoFixoPorUnidade + custosFixosValor) / (1 - taxasPercentuais / 100);
}

export function calcularMargemLiquida(
  precoVenda: number,
  custoProducao: number,
  taxasPercentuais: number,
  custoFixoPorUnidade: number,
  custosFixosValor: number
): number {
  if (precoVenda === 0) return 0;
  const valorTaxas = (precoVenda * taxasPercentuais) / 100;
  const lucroLiquido = precoVenda - custoProducao - valorTaxas - custoFixoPorUnidade - custosFixosValor;
  return (lucroLiquido / precoVenda) * 100;
}
