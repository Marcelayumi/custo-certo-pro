/**
 * Semântica da revisão de fichas:
 * "reconhecido na planilha" ≠ "pronto para precificação".
 *
 * Pronto = vinculado a cadastro com dados de compra completos.
 * Identificado incompleto = vinculado (ou nome batido) sem preço/qtd de embalagem.
 * Não encontrado = sem cadastro correspondente.
 */

import { compraInsumoEstaCompleta } from '@/lib/importacao/insumos/regraQuantidadeFichaVsCompra';
import type { FichaLoteCard, LinhaFichaLote } from '@/lib/importacao/lote/tiposLote';
import { normalizarTexto } from '@/lib/importacao/texto';
import { abaPareceQualquerCatalogo } from '@/lib/importacao/lote/lerFontesImportacao';

export type StatusIngredienteRevisao =
  | 'pronto'
  | 'identificado-incompleto'
  | 'nao-encontrado'
  | 'ignorado';

export type InsumoCompraRef = {
  id: string;
  nome: string;
  custo_embalagem: number;
  quantidade_embalagem: number;
  unidade_base?: string;
};

export type ContagemStatusIngredientes = {
  prontos: number;
  identificadosIncompletos: number;
  naoEncontrados: number;
  ignorados: number;
  /** Nomes únicos (normalizados) sem compra completa ou ausentes. */
  nomesUnicosSemCompra: string[];
  totalUnicos: number;
};

const LIMIAR_ORIENTACAO_AUSENTES = 5;
const LIMIAR_ORIENTACAO_FRACAO = 0.4;

export function classificarLinhaIngrediente(
  linha: LinhaFichaLote,
  insumosPorId: Map<string, InsumoCompraRef>,
): StatusIngredienteRevisao {
  if (linha.decisaoInsumoAusente === 'ignorar') return 'ignorado';

  if (linha.insumoAusenteNome) {
    return 'nao-encontrado';
  }

  const id = linha.insumoSelecionadoId;
  if (!id) {
    // Nome lido na planilha, mas sem vínculo explícito ao cadastro
    return 'identificado-incompleto';
  }

  const cadastro = insumosPorId.get(id);
  if (!cadastro) return 'identificado-incompleto';

  return compraInsumoEstaCompleta(cadastro) ? 'pronto' : 'identificado-incompleto';
}

export function agregarStatusIngredientesCards(
  cards: FichaLoteCard[],
  insumosPorId: Map<string, InsumoCompraRef>,
): ContagemStatusIngredientes {
  const nomesUnicos = new Map<string, StatusIngredienteRevisao>();
  let prontos = 0;
  let identificadosIncompletos = 0;
  let naoEncontrados = 0;
  let ignorados = 0;

  for (const card of cards) {
    if (card.status === 'ignorada' || card.decisaoProdutoAusente === 'ignorar') continue;
    for (const linha of card.linhas) {
      if (!linha.registro && !linha.insumoAusenteNome) continue;
      const status = classificarLinhaIngrediente(linha, insumosPorId);
      const nome =
        linha.registro?.nomeInsumo ||
        linha.insumoAusenteNome ||
        '';
      const chave = normalizarTexto(nome);
      if (!chave) continue;

      // Contagem por linha (resumo do card agrega depois)
      if (status === 'pronto') prontos += 1;
      else if (status === 'identificado-incompleto') identificadosIncompletos += 1;
      else if (status === 'nao-encontrado') naoEncontrados += 1;
      else ignorados += 1;

      const prev = nomesUnicos.get(chave);
      // Pior status prevalece no conjunto único
      if (!prev || prioridadeStatus(status) > prioridadeStatus(prev)) {
        nomesUnicos.set(chave, status);
      }
    }
  }

  const nomesUnicosSemCompra = [...nomesUnicos.entries()]
    .filter(([, s]) => s === 'nao-encontrado' || s === 'identificado-incompleto')
    .map(([n]) => n);

  return {
    prontos,
    identificadosIncompletos,
    naoEncontrados,
    ignorados,
    nomesUnicosSemCompra,
    totalUnicos: nomesUnicos.size,
  };
}

function prioridadeStatus(s: StatusIngredienteRevisao): number {
  switch (s) {
    case 'nao-encontrado':
      return 3;
    case 'identificado-incompleto':
      return 2;
    case 'pronto':
      return 1;
    default:
      return 0;
  }
}

export type SugestaoImportarIngredientes = {
  sugerir: boolean;
  totalFichas: number;
  totalIngredientesUnicos: number;
  semCadastroCompra: number;
  motivo: 'muitos-ausentes' | 'fracao-alta' | 'escolha-fichas-sem-base' | null;
};

/**
 * Orientação educativa ao optar por Fichas Técnicas sem base de compra
 * a ser processada antes (fluxo Ingredientes → Fichas).
 * Não criar fluxo paralelo — só decide se o componente existente deve aparecer.
 */
export function deveMostrarOrientacaoEscolhaFichas(input: {
  faseOrientacao: 'idle' | 'sugerir' | 'dispensada';
  /** Workbook misto com catálogo válido que será importado antes das fichas. */
  baseSeraProcessadaAntes: boolean;
}): boolean {
  if (input.faseOrientacao === 'dispensada') return false;
  if (input.baseSeraProcessadaAntes) return false;
  return true;
}

/** Sugestão provisória antes das fichas serem construídas (escolha na análise). */
export function montarSugestaoOrientacaoEscolhaFichas(input: {
  totalFichas: number;
  totalIngredientesEstimado: number;
}): SugestaoImportarIngredientes {
  const totalIngredientesUnicos = Math.max(0, input.totalIngredientesEstimado);
  return {
    sugerir: true,
    totalFichas: Math.max(1, input.totalFichas),
    totalIngredientesUnicos,
    semCadastroCompra: totalIngredientesUnicos,
    motivo: 'escolha-fichas-sem-base',
  };
}

export function deveSugerirImportarIngredientesPrimeiro(input: {
  cards: FichaLoteCard[];
  insumosPorId: Map<string, InsumoCompraRef>;
  limiarAusentes?: number;
  limiarFracao?: number;
}): SugestaoImportarIngredientes {
  const limiar = input.limiarAusentes ?? LIMIAR_ORIENTACAO_AUSENTES;
  const fracao = input.limiarFracao ?? LIMIAR_ORIENTACAO_FRACAO;
  const cardsAtivos = input.cards.filter(
    (c) => c.status !== 'ignorada' && c.decisaoProdutoAusente !== 'ignorar',
  );
  const agg = agregarStatusIngredientesCards(cardsAtivos, input.insumosPorId);
  const semCompra = agg.nomesUnicosSemCompra.length;
  const total = agg.totalUnicos;

  if (total === 0) {
    return {
      sugerir: false,
      totalFichas: cardsAtivos.length,
      totalIngredientesUnicos: 0,
      semCadastroCompra: 0,
      motivo: null,
    };
  }

  const fracaoSem = semCompra / total;
  const porLimiar = semCompra >= limiar;
  const porFracao = semCompra >= 3 && fracaoSem >= fracao;

  return {
    sugerir: porLimiar || porFracao,
    totalFichas: cardsAtivos.length,
    totalIngredientesUnicos: total,
    semCadastroCompra: semCompra,
    motivo: porLimiar ? 'muitos-ausentes' : porFracao ? 'fracao-alta' : null,
  };
}

export type CatalogoDetectado = {
  nomeArquivo: string;
  nomeAba: string;
  cabecalhos: string[];
};

/** Confiança alta: reutiliza a regra homologada de catálogo de insumos/embalagens. */
export function detectarPossivelAbaIngredientes(
  catalogos: CatalogoDetectado[],
): CatalogoDetectado | null {
  const validos = catalogos.filter((c) => abaPareceQualquerCatalogo(c.cabecalhos));
  return validos[0] ?? null;
}

export function montarMapaInsumosCompra(
  insumos: Array<{
    id: string;
    nome: string;
    custo_embalagem: number;
    quantidade_embalagem: number;
    unidade_base?: string;
  }>,
): Map<string, InsumoCompraRef> {
  const map = new Map<string, InsumoCompraRef>();
  for (const i of insumos) {
    map.set(i.id, {
      id: i.id,
      nome: i.nome,
      custo_embalagem: Number(i.custo_embalagem) || 0,
      quantidade_embalagem: Number(i.quantidade_embalagem) || 0,
      unidade_base: i.unidade_base,
    });
  }
  return map;
}
