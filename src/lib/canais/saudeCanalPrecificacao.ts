import { calcularPrecoCanalSugerido } from '@/lib/precificacao/calcularPrecoCanal';

export type StatusSaudeCanal = 'atualizado' | 'revisao' | 'prejuizo' | 'sem-preco';

const EPS = 0.009;
const LIMIAR_REVISAO_RELATIVO = 0.01;
const LIMIAR_REVISAO_ABSOLUTO = 0.5;

export function calcularTaxasCanal(
  preco: number,
  taxaPercentual: number,
  taxaFixa: number,
): number {
  return (preco * taxaPercentual) / 100 + taxaFixa;
}

export function calcularLucroUnitarioCanal(
  precoUtilizado: number,
  custoUnitario: number,
  taxaPercentual: number,
  taxaFixa: number,
): number {
  if (precoUtilizado <= 0) return 0;
  return precoUtilizado - custoUnitario - calcularTaxasCanal(precoUtilizado, taxaPercentual, taxaFixa);
}

export function calcularMargemLiquidaCanal(
  precoUtilizado: number,
  custoUnitario: number,
  taxaPercentual: number,
  taxaFixa: number,
): number {
  if (precoUtilizado <= 0) return 0;
  const lucro = calcularLucroUnitarioCanal(precoUtilizado, custoUnitario, taxaPercentual, taxaFixa);
  return (lucro / precoUtilizado) * 100;
}

export type DiagnosticoSaudeCanal = {
  status: StatusSaudeCanal;
  precoSugerido: number;
  precoUtilizado: number | null;
  diferencaPreco: number | null;
  lucroUnitario: number | null;
  margemAtual: number | null;
  margemAnterior: number | null;
  perdaMargemPontos: number | null;
  temHistoricoMargem: boolean;
};

export function calcularPrecoSugeridoCanal(
  precoRecomendadoBase: number,
  taxaPercentual: number,
  taxaFixa: number,
): number {
  return calcularPrecoCanalSugerido(precoRecomendadoBase, taxaPercentual, taxaFixa);
}

function revisaoRecomendada(precoSugerido: number, precoUtilizado: number): boolean {
  const diferenca = precoSugerido - precoUtilizado;
  if (diferenca <= EPS) return false;
  const limiar = Math.max(LIMIAR_REVISAO_ABSOLUTO, precoSugerido * LIMIAR_REVISAO_RELATIVO);
  return diferenca >= limiar;
}

export function avaliarSaudeCanal(input: {
  precoRecomendadoBase: number;
  precoUtilizado: number | null;
  custoUnitario: number;
  taxaPercentual: number;
  taxaFixa: number;
  precoBaseReferencia?: number | null;
}): DiagnosticoSaudeCanal {
  const precoSugerido = calcularPrecoSugeridoCanal(
    input.precoRecomendadoBase,
    input.taxaPercentual,
    input.taxaFixa,
  );

  const precoUtilizado =
    input.precoUtilizado != null && input.precoUtilizado > 0 ? input.precoUtilizado : null;

  if (!precoUtilizado) {
    return {
      status: 'sem-preco',
      precoSugerido,
      precoUtilizado: null,
      diferencaPreco: null,
      lucroUnitario: null,
      margemAtual: null,
      margemAnterior: null,
      perdaMargemPontos: null,
      temHistoricoMargem: false,
    };
  }

  const lucroUnitario = calcularLucroUnitarioCanal(
    precoUtilizado,
    input.custoUnitario,
    input.taxaPercentual,
    input.taxaFixa,
  );
  const margemAtual = calcularMargemLiquidaCanal(
    precoUtilizado,
    input.custoUnitario,
    input.taxaPercentual,
    input.taxaFixa,
  );

  const precoBaseReferencia =
    input.precoBaseReferencia != null && input.precoBaseReferencia > 0
      ? input.precoBaseReferencia
      : null;

  const temHistoricoMargem =
    precoBaseReferencia != null &&
    input.precoRecomendadoBase > 0 &&
    Math.abs(precoBaseReferencia - input.precoRecomendadoBase) >= 0.01;

  let margemAnterior: number | null = null;
  let perdaMargemPontos: number | null = null;

  if (temHistoricoMargem && precoBaseReferencia != null) {
    const custoEstimadoAnterior =
      input.custoUnitario * (precoBaseReferencia / input.precoRecomendadoBase);
    margemAnterior = calcularMargemLiquidaCanal(
      precoUtilizado,
      custoEstimadoAnterior,
      input.taxaPercentual,
      input.taxaFixa,
    );
    perdaMargemPontos = margemAnterior - margemAtual;
  }

  const diferencaPreco = precoUtilizado - precoSugerido;

  let status: StatusSaudeCanal = 'atualizado';
  if (lucroUnitario < -EPS) {
    status = 'prejuizo';
  } else if (revisaoRecomendada(precoSugerido, precoUtilizado)) {
    status = 'revisao';
  }

  return {
    status,
    precoSugerido,
    precoUtilizado,
    diferencaPreco,
    lucroUnitario,
    margemAtual,
    margemAnterior,
    perdaMargemPontos,
    temHistoricoMargem,
  };
}

export const ROTULO_STATUS_SAUDE_CANAL: Record<StatusSaudeCanal, string> = {
  atualizado: 'Atualizado',
  revisao: 'Revisão recomendada',
  prejuizo: 'Risco de prejuízo',
  'sem-preco': 'Sem preço praticado',
};
