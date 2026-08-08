import type { ItemImportacao } from '@/lib/importacao/lote/tiposLote';
import {
  contagemEstatisticasCorrecoes,
  rotuloUnidadeExibicao,
  type CorrecaoInteligente,
  type EstatisticasCorrecoesAplicadas,
} from '@/lib/importacao/correcoesInteligentes/tiposCorrecoes';
import type { PlanilhaLida } from '@/lib/importacao/tiposImportacao';
import type { UnidadeCompra } from '@/lib/insumos/compraInsumo';

/** Aplica patches aceitos em uma lista de linhas (mutação imutável). */
export function aplicarPatchesEmLinhas(
  linhas: Record<string, string>[],
  correcoes: CorrecaoInteligente[],
): Record<string, string>[] {
  const clone = linhas.map((l) => ({ ...l }));

  for (const correcao of correcoes) {
    if (correcao.estado !== 'aceita') continue;
    for (const patch of correcao.patches) {
      if (!patch.valorCorrigido) continue;
      const linha = clone[patch.indiceLinha];
      if (!linha) continue;
      linha[patch.coluna] = patch.valorCorrigido;
    }
  }

  return clone;
}

export function aplicarCorrecoesNaPlanilha(
  planilha: PlanilhaLida,
  correcoes: CorrecaoInteligente[],
): PlanilhaLida {
  return {
    ...planilha,
    linhas: aplicarPatchesEmLinhas(planilha.linhas, correcoes),
  };
}

/** No lote, cada correção pode apontar para um item via origemItemId. */
export function aplicarCorrecoesNosItensLote(
  itens: ItemImportacao[],
  correcoes: CorrecaoInteligente[],
): ItemImportacao[] {
  return itens.map((item) => {
    const doItem = correcoes.filter((c) => c.origemItemId === item.id);
    if (doItem.length === 0) return item;
    return {
      ...item,
      planilha: aplicarCorrecoesNaPlanilha(item.planilha, doItem),
    };
  });
}

export function restaurarCorrecao(
  correcoes: CorrecaoInteligente[],
  id: string,
): CorrecaoInteligente[] {
  return correcoes.map((c) =>
    c.id === id
      ? {
          ...c,
          estado: 'restaurada' as const,
          unidadeEscolhida: undefined,
        }
      : c,
  );
}

export function aceitarCorrecao(
  correcoes: CorrecaoInteligente[],
  id: string,
): CorrecaoInteligente[] {
  return correcoes.map((c) => {
    if (c.id !== id) return c;
    if (c.tipo === 'unidade-escolha' && !c.unidadeEscolhida) return c;
    return { ...c, estado: 'aceita' as const };
  });
}

export function escolherUnidadeCorrecao(
  correcoes: CorrecaoInteligente[],
  id: string,
  unidade: UnidadeCompra,
): CorrecaoInteligente[] {
  const rotulo = rotuloUnidadeExibicao(unidade);
  return correcoes.map((c) => {
    if (c.id !== id) return c;
    return {
      ...c,
      estado: 'aceita' as const,
      unidadeEscolhida: unidade,
      valorCorrigidoExibicao: rotulo,
      patches: c.patches.map((p) => ({ ...p, valorCorrigido: rotulo })),
    };
  });
}

export function estatisticasDasCorrecoesAceitas(
  correcoes: CorrecaoInteligente[],
): EstatisticasCorrecoesAplicadas {
  return contagemEstatisticasCorrecoes(correcoes);
}

/** Bloqueia avanço se ainda houver unidade-escolha sem unidade escolhida. */
export function correcoesImpedemAvanco(correcoes: CorrecaoInteligente[]): boolean {
  return correcoes.some(
    (c) =>
      c.tipo === 'unidade-escolha' &&
      c.estado !== 'restaurada' &&
      !c.unidadeEscolhida,
  );
}
