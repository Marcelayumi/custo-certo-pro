import {
  construirFichasLote,
  sugerirMapeamentoLoteFichas,
  type ItemImportacao,
} from '@/lib/importacao/lote';
import type { MapeamentoColunas } from '@/lib/importacao';
import type { FichaLoteCard } from '@/lib/importacao/lote';
import type { CorrecaoInteligente } from '@/lib/importacao/correcoesInteligentes';
import type { CatalogoDetectadoFonte } from '@/lib/importacao/lote/lerFontesImportacao';

/** Snapshot das fichas guardadas enquanto a jornada trata ingredientes/embalagens. */
export type StashFichasPausadas = {
  itensLote: ItemImportacao[];
  cardsFicha: FichaLoteCard[];
  mapeamento: MapeamentoColunas;
  cabecalhosLote: string[];
  correcoes: CorrecaoInteligente[];
  catalogosDetectados: CatalogoDetectadoFonte[];
};

export function temFichasPendentesNoStash(
  stash: StashFichasPausadas | null | undefined,
): boolean {
  return Boolean(stash && stash.itensLote.length > 0);
}

/**
 * Resumo final + "Prepare sua precificação" só quando não há fichas
 * do mesmo arquivo aguardando continuidade.
 */
export function deveMostrarResumoFinalImportacao(
  stash: StashFichasPausadas | null | undefined,
): boolean {
  return !temFichasPendentesNoStash(stash);
}

/**
 * Após importar insumos, exibe a transição intermediária (não a conclusão da jornada).
 */
export function deveMostrarTransicaoInsumosParaFichas(
  stash: StashFichasPausadas | null | undefined,
): boolean {
  return temFichasPendentesNoStash(stash);
}

export function mapeamentoStashEstaPreenchido(mapeamento: MapeamentoColunas): boolean {
  return Object.values(mapeamento).some((campo) => campo != null && campo !== '');
}

/** Estima quantas fichas/produtos o stash ainda precisa processar. */
export function estimarQuantidadeFichasNoStash(
  stash: Pick<StashFichasPausadas, 'itensLote' | 'mapeamento' | 'cardsFicha'>,
): number {
  if (stash.itensLote.length === 0) return 0;
  if (stash.cardsFicha.length > 0) return stash.cardsFicha.length;
  const mapeamento = mapeamentoStashEstaPreenchido(stash.mapeamento)
    ? stash.mapeamento
    : sugerirMapeamentoLoteFichas(stash.itensLote).mapeamento;
  const { cards } = construirFichasLote(stash.itensLote, {
    mapeamento,
    produtos: [],
    insumos: [],
  });
  return cards.length;
}

export function mensagemToastPosImportacaoInsumos(opts: {
  temFichasPendentes: boolean;
}): string {
  return opts.temFichasPendentes
    ? 'Ingredientes e embalagens processados. Ainda há fichas técnicas neste arquivo.'
    : 'Importação concluída';
}

export function montarMensagemTransicaoInsumosParaFichas(opts: {
  qtdIngredientes: number;
  qtdEmbalagens: number;
  qtdFichas: number;
}): { titulo: string; corpo: string; cta: string } {
  const partesProcessados: string[] = [];
  if (opts.qtdIngredientes > 0) {
    partesProcessados.push(
      opts.qtdIngredientes === 1
        ? '1 ingrediente'
        : `${opts.qtdIngredientes} ingredientes`,
    );
  }
  if (opts.qtdEmbalagens > 0) {
    partesProcessados.push(
      opts.qtdEmbalagens === 1 ? '1 embalagem' : `${opts.qtdEmbalagens} embalagens`,
    );
  }
  const processados =
    partesProcessados.length > 0
      ? `${partesProcessados.join(' e ')} foram processados.`
      : 'Os itens da base de compras foram processados.';

  const fichas =
    opts.qtdFichas === 1
      ? 'Encontramos também 1 ficha técnica neste arquivo.'
      : `Encontramos também ${opts.qtdFichas} fichas técnicas neste arquivo.`;

  return {
    titulo: 'Ingredientes e embalagens concluídos',
    corpo: `${processados} ${fichas} Agora vamos utilizar os ingredientes que acabamos de cadastrar para reconhecer automaticamente os itens utilizados nas suas receitas.`,
    cta: 'Continuar para as fichas técnicas',
  };
}

export type ContagemInsumosImportados = {
  ingredientes: number;
  embalagens: number;
};

export function contarInsumosImportadosNasLinhas(
  linhas: Array<{
    status: string;
    registro: { categoria?: string } | null;
    decisaoDuplicado?: string;
    preparadoNaImportacao?: boolean;
  }>,
): ContagemInsumosImportados {
  let ingredientes = 0;
  let embalagens = 0;
  for (const linha of linhas) {
    const podeContar =
      (linha.status === 'ok' && !!linha.preparadoNaImportacao) ||
      (linha.status === 'duplicado' &&
        (linha.decisaoDuplicado === 'atualizar' || linha.decisaoDuplicado === 'criar-novo'));
    if (!podeContar || !linha.registro) continue;
    if (linha.registro.categoria === 'embalagem') embalagens += 1;
    else ingredientes += 1;
  }
  return { ingredientes, embalagens };
}

/**
 * Resolve mapeamento/cabeçalhos para retomar fichas após insumos
 * (reutiliza stash; sugere mapeamento se ainda estiver vazio).
 */
export function resolverMapeamentoParaRetomadaFichas(
  stash: StashFichasPausadas,
): {
  mapeamento: MapeamentoColunas;
  cabecalhosLote: string[];
  mensagemAssistente: string;
  mapeamentoJaExistia: boolean;
} {
  const mapeamentoJaExistia = mapeamentoStashEstaPreenchido(stash.mapeamento);
  if (mapeamentoJaExistia) {
    return {
      mapeamento: stash.mapeamento,
      cabecalhosLote:
        stash.cabecalhosLote.length > 0
          ? stash.cabecalhosLote
          : sugerirMapeamentoLoteFichas(stash.itensLote).cabecalhosUniao,
      mensagemAssistente: '',
      mapeamentoJaExistia: true,
    };
  }
  const sugestao = sugerirMapeamentoLoteFichas(stash.itensLote);
  return {
    mapeamento: sugestao.mapeamento,
    cabecalhosLote: sugestao.cabecalhosUniao,
    mensagemAssistente: sugestao.mensagemAssistente,
    mapeamentoJaExistia: false,
  };
}

/**
 * Decide se a etapa Revisão deve usar cards de lote (não a tabela unitária).
 * Evita tela vazia Registro/Detalhes/Status quando há fichas em itensLote.
 */
export function deveExibirRevisaoFichasLote(opts: {
  modoLoteFichas: boolean;
  tipoId: string | null | undefined;
  qtdItensLote: number;
  fluxoLoteElegivel: boolean;
}): boolean {
  if (opts.modoLoteFichas) return true;
  return (
    opts.tipoId === 'fichas' && opts.qtdItensLote > 0 && opts.fluxoLoteElegivel
  );
}
