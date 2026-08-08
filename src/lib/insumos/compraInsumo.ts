import type { UnidadeBase } from '@/types';
import { getUnidadeAbreviada } from '@/lib/formatters';

/** Unidades exibidas no formulário (convertidas para unidade base ao salvar). */
export type UnidadeCompra = 'g' | 'kg' | 'ml' | 'L' | 'unidade' | 'mm' | 'cm' | 'm';

export type DimensaoUnidade = 'massa' | 'volume' | 'comprimento' | 'contagem';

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
const FATOR_M_PARA_MM = 1000;
const FATOR_CM_PARA_MM = 10;

export function dimensaoUnidadeCompra(unidade: UnidadeCompra): DimensaoUnidade {
  switch (unidade) {
    case 'kg':
    case 'g':
      return 'massa';
    case 'L':
    case 'ml':
      return 'volume';
    case 'm':
    case 'cm':
    case 'mm':
      return 'comprimento';
    case 'unidade':
      return 'contagem';
  }
}

export function dimensaoUnidadeBase(unidade: UnidadeBase): DimensaoUnidade {
  switch (unidade) {
    case 'g':
      return 'massa';
    case 'ml':
      return 'volume';
    case 'mm':
      return 'comprimento';
    case 'unidade':
      return 'contagem';
  }
}

/** Converte a quantidade informada na embalagem para a unidade base persistida (g, ml, mm ou unidade). */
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
    case 'm':
      return { valor: quantidadeEmbalagem * FATOR_M_PARA_MM, unidade_base: 'mm' };
    case 'cm':
      return { valor: quantidadeEmbalagem * FATOR_CM_PARA_MM, unidade_base: 'mm' };
    case 'mm':
      return { valor: quantidadeEmbalagem, unidade_base: 'mm' };
    case 'unidade':
      return { valor: quantidadeEmbalagem, unidade_base: 'unidade' };
    default:
      return { valor: quantidadeEmbalagem, unidade_base: 'g' };
  }
}

/**
 * Converte entre unidades de compra da mesma dimensão.
 * Retorna null se as dimensões forem incompatíveis (ex.: kg → m).
 */
export function converterQuantidadeEntreUnidadesCompra(
  quantidade: number,
  de: UnidadeCompra,
  para: UnidadeCompra,
): number | null {
  if (!Number.isFinite(quantidade)) return null;
  if (dimensaoUnidadeCompra(de) !== dimensaoUnidadeCompra(para)) return null;
  const origem = converterQuantidadeParaUnidadeBase(quantidade, de);
  const umPara = converterQuantidadeParaUnidadeBase(1, para);
  if (umPara.valor === 0) return null;
  return origem.valor / umPara.valor;
}

function unidadeCompraEhComprimento(u: UnidadeCompra): boolean {
  return dimensaoUnidadeCompra(u) === 'comprimento';
}

/** Monta o payload persistido: valor pago ÷ quantidade da embalagem = custo unitário. */
export function montarPayloadQuantidadeCompra(input: {
  quantidadeEmbalagem: number;
  unidadeCompra: UnidadeCompra;
  categoria: 'ingrediente' | 'embalagem';
}): PayloadQuantidadeCompra {
  // Embalagens em geral contam por unidade; comprimento (rolo/fita) preserva mm/cm/m.
  const unidadeCompra =
    input.categoria === 'embalagem' && !unidadeCompraEhComprimento(input.unidadeCompra)
      ? 'unidade'
      : input.unidadeCompra;
  const convertido = converterQuantidadeParaUnidadeBase(input.quantidadeEmbalagem, unidadeCompra);

  return {
    quantidade_embalagem: convertido.valor,
    unidade_base:
      input.categoria === 'embalagem' && !unidadeCompraEhComprimento(input.unidadeCompra)
        ? 'unidade'
        : convertido.unidade_base,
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

  if (unidadeBase === 'mm') {
    return { quantidadeEmbalagem: quantidade, unidadeCompra: 'mm' };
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

/** Quantidade da compra em formato legível no card (ex.: 1 kg, 500 ml, 100 un, 10 m). */
export function formatarQuantidadeCompraCard(
  quantidadeSalva: number,
  unidadeBase: UnidadeBase,
): string {
  const quantidade = Number(quantidadeSalva);
  if (!Number.isFinite(quantidade) || quantidade <= 0) return '';

  const formatar = (valor: number) =>
    new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 4 }).format(valor);

  if (unidadeBase === 'unidade') {
    return `${formatar(quantidade)} un`;
  }

  if (unidadeBase === 'ml') {
    if (quantidade >= FATOR_L_PARA_ML && quantidade % FATOR_L_PARA_ML === 0) {
      return `${formatar(quantidade / FATOR_L_PARA_ML)} L`;
    }
    return `${formatar(quantidade)} ml`;
  }

  if (unidadeBase === 'mm') {
    if (quantidade >= FATOR_M_PARA_MM && quantidade % FATOR_M_PARA_MM === 0) {
      return `${formatar(quantidade / FATOR_M_PARA_MM)} m`;
    }
    if (quantidade >= FATOR_CM_PARA_MM && quantidade % FATOR_CM_PARA_MM === 0) {
      return `${formatar(quantidade / FATOR_CM_PARA_MM)} cm`;
    }
    return `${formatar(quantidade)} mm`;
  }

  if (quantidade >= FATOR_KG_PARA_G && quantidade % FATOR_KG_PARA_G === 0) {
    return `${formatar(quantidade / FATOR_KG_PARA_G)} kg`;
  }

  return `${formatar(quantidade)} g`;
}

export const UNIDADES_COMPRA_INGREDIENTE: { valor: UnidadeCompra; label: string }[] = [
  { valor: 'g', label: 'g' },
  { valor: 'kg', label: 'kg' },
  { valor: 'ml', label: 'ml' },
  { valor: 'L', label: 'L' },
  { valor: 'unidade', label: 'un' },
  { valor: 'mm', label: 'mm' },
  { valor: 'cm', label: 'cm' },
  { valor: 'm', label: 'm' },
];
