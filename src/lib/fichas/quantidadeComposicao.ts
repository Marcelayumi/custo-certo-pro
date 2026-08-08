import { getUnidadeAbreviada } from '@/lib/formatters';
import type { UnidadeBase } from '@/types';

/** Unidade em que o usuário informa a quantidade na composição da ficha. */
export type UnidadeEntradaComposicao = UnidadeBase | 'embalagem';

export function insumoPermiteEntradaEmbalagem(quantidadeEmbalagem: number): boolean {
  return Number.isFinite(quantidadeEmbalagem) && quantidadeEmbalagem > 0;
}

export function opcoesUnidadeEntradaInsumo(
  unidadeBase: UnidadeBase,
  quantidadeEmbalagem: number,
): UnidadeEntradaComposicao[] {
  const opcoes: UnidadeEntradaComposicao[] = [unidadeBase];
  if (insumoPermiteEntradaEmbalagem(quantidadeEmbalagem)) {
    opcoes.push('embalagem');
  }
  return opcoes;
}

export function normalizarUnidadeEntradaInsumo(
  unidadeEntrada: UnidadeEntradaComposicao | undefined,
  unidadeBase: UnidadeBase,
  quantidadeEmbalagem: number,
): UnidadeEntradaComposicao {
  const permitidas = opcoesUnidadeEntradaInsumo(unidadeBase, quantidadeEmbalagem);
  if (unidadeEntrada && permitidas.includes(unidadeEntrada)) {
    return unidadeEntrada;
  }
  return unidadeBase;
}

/** Converte quantidade informada pelo usuário para unidade base (g/ml/un) persistida na API. */
export function quantidadeComposicaoParaBase(
  quantidade: number,
  unidadeEntrada: UnidadeEntradaComposicao,
  quantidadeEmbalagem: number,
): number {
  if (!Number.isFinite(quantidade) || quantidade <= 0) return 0;
  if (unidadeEntrada === 'embalagem') {
    if (!insumoPermiteEntradaEmbalagem(quantidadeEmbalagem)) return quantidade;
    return quantidade * quantidadeEmbalagem;
  }
  return quantidade;
}

export function labelUnidadeEntrada(unidade: UnidadeEntradaComposicao): string {
  if (unidade === 'embalagem') return 'Embalagem';
  return getUnidadeAbreviada(unidade);
}

export function labelUnidadeEntradaCurto(unidade: UnidadeEntradaComposicao): string {
  if (unidade === 'embalagem') return 'Emb.';
  return getUnidadeAbreviada(unidade);
}

/** Texto auxiliar: equivalência em unidade base ao usar embalagens. */
export function hintEquivalenciaEmbalagem(
  quantidade: number,
  quantidadeEmbalagem: number,
  unidadeBase: UnidadeBase,
): string | null {
  if (!insumoPermiteEntradaEmbalagem(quantidadeEmbalagem) || quantidade <= 0) return null;
  const total = quantidadeComposicaoParaBase(quantidade, 'embalagem', quantidadeEmbalagem);
  const un = getUnidadeAbreviada(unidadeBase);
  const qtdFmt = Number.isInteger(total) ? String(total) : total.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
  return `= ${qtdFmt} ${un}`;
}

export function unidadeRendimentoParaBase(unidade?: string | null): UnidadeBase {
  if (unidade === 'ml') return 'ml';
  if (unidade === 'unidade') return 'unidade';
  if (unidade === 'mm') return 'mm';
  return 'g';
}
