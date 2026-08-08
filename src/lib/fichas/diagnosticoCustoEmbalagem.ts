/**
 * Proteção de custo de embalagem na ficha.
 * Primária: compatibilidade dimensional. Secundária: subtotal ~0.
 *
 * Quando o custo não pode ser comprovado com segurança:
 * - `custoPendente = true` (exibição: "A revisar", nunca R$ 0,00 enganoso)
 * - `subtotal` numérico permanece para compatibilidade interna (não altera fórmulas)
 */

import { mensagemIncompatibilidadeModal } from '@/lib/insumos/compatibilidadeUnidades';
import type { UnidadeBase } from '@/types';

const LIMIAR_SUBTOTAL_NEGLIGENTE = 0.005;

export type DiagnosticoCustoEmbalagemLinha = {
  inconsistente: boolean;
  subtotal: number;
  motivo: string | null;
  /** true quando a causa é dimensão incompatível (não só número baixo). */
  incompatibilidadeDimensional: boolean;
  /**
   * Custo não determinado com segurança — UI deve exibir "A revisar"
   * em vez de formatar o subtotal como moeda.
   */
  custoPendente: boolean;
};

export function rotuloCustoPendente(): string {
  return 'A revisar';
}

export function diagnosticarCustoEmbalagemNaFicha(input: {
  quantidadeNaFicha: number;
  custoUnitarioCatalogo: number;
  nomeItem?: string;
  /** Unidade-base do catálogo (g/ml/unidade/mm). */
  unidadeBaseCatalogo?: UnidadeBase | string | null;
  /**
   * Unidade de uso na ficha. Embalagens no modal são sempre "unidade".
   * Default: unidade (contagem).
   */
  unidadeUsoFicha?: string | null;
}): DiagnosticoCustoEmbalagemLinha {
  const qtd = Number(input.quantidadeNaFicha);
  const unit = Number(input.custoUnitarioCatalogo);
  const subtotalBase = qtd > 0 && unit > 0 ? unit * qtd : 0;

  if (qtd > 0 && input.unidadeBaseCatalogo) {
    const msgDim = mensagemIncompatibilidadeModal({
      nomeItem: input.nomeItem ?? 'Embalagem',
      unidadeUsoFicha: input.unidadeUsoFicha ?? 'unidade',
      unidadeBaseCatalogo: input.unidadeBaseCatalogo,
    });
    if (msgDim) {
      return {
        inconsistente: true,
        subtotal: subtotalBase,
        motivo: msgDim,
        incompatibilidadeDimensional: true,
        custoPendente: true,
      };
    }
  }

  if (!(qtd > 0)) {
    return {
      inconsistente: false,
      subtotal: 0,
      motivo: null,
      incompatibilidadeDimensional: false,
      custoPendente: false,
    };
  }
  if (!(unit > 0)) {
    return {
      inconsistente: true,
      subtotal: 0,
      motivo: 'Embalagem sem custo de compra no catálogo',
      incompatibilidadeDimensional: false,
      custoPendente: true,
    };
  }
  const subtotal = unit * qtd;
  if (subtotal > 0 && subtotal < LIMIAR_SUBTOTAL_NEGLIGENTE) {
    return {
      inconsistente: true,
      subtotal,
      motivo:
        'Custo da embalagem ficou inconsistente (próximo de zero). Verifique a unidade de compra no catálogo.',
      incompatibilidadeDimensional: false,
      custoPendente: true,
    };
  }
  return {
    inconsistente: false,
    subtotal,
    motivo: null,
    incompatibilidadeDimensional: false,
    custoPendente: false,
  };
}
