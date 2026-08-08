/**
 * Recomendações de revisão de unidade na ficha (atenção, não bloqueio).
 * Estruturado para futura evolução: equivalências explícitas (1 un = 30 cm, etc.).
 */

import {
  avaliarCompatibilidadeUnidadeFicha,
  rotuloDimensaoCurto,
  type AvaliacaoCompatibilidadeUnidade,
} from '@/lib/insumos/compatibilidadeUnidades';

export type ItemUnidadeParaRevisao = {
  id: string;
  nome: string;
  /** Unidade-base do cadastro (g/ml/unidade/mm…). */
  unidadeBaseCatalogo: string | null | undefined;
  /** Unidade de uso na ficha (embalagens no editor: sempre "unidade"). */
  unidadeUsoFicha: string | null | undefined;
  /** Reserva para futura equivalência informada pelo usuário (ex.: 1 un = 30 cm). */
  equivalenciaInformada?: { quantidadeBase: number; unidadeBase: string } | null;
};

export type RecomendacaoUnidadeFicha = {
  id: string;
  nomeItem: string;
  titulo: string;
  mensagem: string;
  avaliacao: AvaliacaoCompatibilidadeUnidade;
  /** Quando houver equivalência futura confirmada, não recomenda. */
  resolvidaPorEquivalencia: boolean;
};

/**
 * Lista itens com incompatibilidade dimensional que merecem revisão no Assistente.
 * Não bloqueia salvamento nem precificação.
 */
export function listarRecomendacoesUnidadeFicha(
  itens: ItemUnidadeParaRevisao[],
): RecomendacaoUnidadeFicha[] {
  const out: RecomendacaoUnidadeFicha[] = [];
  for (const item of itens) {
    if (item.equivalenciaInformada) {
      // Futuro: validar se a equivalência cobre a dimensão; por ora, marca resolvido.
      continue;
    }
    const aval = avaliarCompatibilidadeUnidadeFicha({
      nomeItem: item.nome,
      unidadeUsoFicha: item.unidadeUsoFicha,
      unidadeBaseCatalogo: item.unidadeBaseCatalogo,
    });
    if (aval.compativel) continue;
    out.push({
      id: item.id,
      nomeItem: item.nome,
      titulo: aval.titulo ?? 'Verificar unidade utilizada',
      mensagem:
        aval.mensagem ??
        `A embalagem "${item.nome}" está cadastrada por ${rotuloDimensaoCurto(aval.dimensaoCatalogo)}, ` +
          `mas nesta ficha aparece em ${rotuloDimensaoCurto(aval.dimensaoUso)}. ` +
          `Isso pode alterar o custo calculado. Revise esta informação para garantir que o custo esteja correto.`,
      avaliacao: aval,
      resolvidaPorEquivalencia: false,
    });
  }
  return out;
}
