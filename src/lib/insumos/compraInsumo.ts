import type { UnidadeBase } from '@/types';
import { getUnidadeAbreviada } from '@/lib/formatters';

/** Unidades exibidas no formulário (convertidas para unidade base ao salvar). */
export type UnidadeCompra = 'g' | 'kg' | 'ml' | 'L' | 'unidade';

export type PayloadQuantidadeCompra = {
  quantidade_embalagem: number;
  unidade_base: UnidadeBase;
};

export type QuantidadeFormulario = {
  quantidadeEmbalagem: number;
  unidadeCompra: UnidadeCompra;
};

const FATOR_KG_PARA_G = 1000;
const FATOR_L_PARA_ML = 1000;

/** Converte a quantidade informada na embalagem para a unidade base persistida (g, ml ou unidade). */
export function converterQuantidadeParaUnidadeBase(
  quantidadeEmbalagem: number,
  unidadeCompra: UnidadeCompra,
): { valor: number; unidade_base: UnidadeBase } {
  switch (unidadeCompra) {
    case 'kg':
      return { valor: quantidadeEmbalagem * FATOR_KG_PARA_G, unidade_base: 'g' };
    case 'L':
      return { valor: quantidadeEmbalagem * FATOR_L_PARA_ML, unidade_base: 'ml' };
    case 'ml':
      return { valor: quantidadeEmbalagem, unidade_base: 'ml' };
    case 'unidade':
      return { valor: quantidadeEmbalagem, unidade_base: 'unidade' };
    default:
      return { valor: quantidadeEmbalagem, unidade_base: 'g' };
  }
}

/** Monta o payload persistido: valor pago ÷ quantidade da embalagem = custo unitário. */
export function montarPayloadQuantidadeCompra(input: {
  quantidadeEmbalagem: number;
  unidadeCompra: UnidadeCompra;
  categoria: 'ingrediente' | 'embalagem';
}): PayloadQuantidadeCompra {
  const unidadeCompra = input.categoria === 'embalagem' ? 'unidade' : input.unidadeCompra;
  const convertido = converterQuantidadeParaUnidadeBase(input.quantidadeEmbalagem, unidadeCompra);

  return {
    quantidade_embalagem: convertido.valor,
    unidade_base: input.categoria === 'embalagem' ? 'unidade' : convertido.unidade_base,
  };
}

/** Preenche o formulário a partir de registros existentes (compatibilidade retroativa). */
export function quantidadeParaFormulario(
  quantidadeSalva: number,
  unidadeBase: UnidadeBase,
): QuantidadeFormulario {
  const quantidade = Number.isFinite(quantidadeSalva) && quantidadeSalva > 0 ? quantidadeSalva : 0;

  if (quantidade === 0) {
    return { quantidadeEmbalagem: 0, unidadeCompra: 'g' };
  }

  if (unidadeBase === 'unidade') {
    return { quantidadeEmbalagem: quantidade, unidadeCompra: 'unidade' };
  }

  if (unidadeBase === 'ml') {
    return { quantidadeEmbalagem: quantidade, unidadeCompra: 'ml' };
  }

  return { quantidadeEmbalagem: quantidade, unidadeCompra: 'g' };
}

export function formularioCompraValido(quantidadeEmbalagem: number): boolean {
  return quantidadeEmbalagem > 0;
}

export function formatarQuantidadeEmbalagem(
  quantidade: number,
  unidadeBase: UnidadeBase,
): string {
  if (quantidade <= 0) return '';
  const valorFormatado = new Intl.NumberFormat('pt-BR', {
    maximumFractionDigits: 4,
  }).format(quantidade);
  return `${valorFormatado} ${getUnidadeAbreviada(unidadeBase)}`;
}

export const UNIDADES_COMPRA_INGREDIENTE: { valor: UnidadeCompra; label: string }[] = [
  { valor: 'g', label: 'g' },
  { valor: 'kg', label: 'kg' },
  { valor: 'ml', label: 'ml' },
  { valor: 'L', label: 'L' },
  { valor: 'unidade', label: 'un' },
];
