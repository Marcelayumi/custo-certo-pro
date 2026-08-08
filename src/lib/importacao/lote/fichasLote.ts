import { avaliarCompatibilidadeUnidadeFicha } from '@/lib/insumos/compatibilidadeUnidades';
import type { UnidadeCompra } from '@/lib/insumos/compraInsumo';
import { colunaPorCampo, sugerirMapeamentoColunas } from '@/lib/importacao/mapeamentoColunas';
import { normalizarTexto, parseNumeroBr } from '@/lib/importacao/texto';
import type { DefinicaoTipoImportacao, MapeamentoColunas } from '@/lib/importacao/tiposImportacao';
import { CAMPOS_FICHA, DEFINICAO_IMPORTACAO_FICHAS } from '@/lib/importacao/tipos/fichas';
import { parseUnidadeImportacao } from '@/lib/importacao/tipos/insumos';
import {
  construirPreVisualizacaoFichas,
  linhaFichaPodeImportar,
  linhaFichaPodePreparar,
} from '@/lib/importacao/validarFichas';
import type { DescarteImportacao } from '@/lib/importacao/descartesImportacao';
import type {
  ContextoValidacaoFichasLote,
  FichaLoteCard,
  ItemImportacao,
  LinhaFichaLote,
  PendenciaFichaLote,
  ResultadoConstrucaoFichasLote,
  StatusFichaLote,
} from '@/lib/importacao/lote/tiposLote';
import {
  classificarTiposReceitaNoLote,
  componenteEhFichaDoLote,
  type TipoReceitaImportacao,
} from '@/lib/importacao/lote/classificarTipoReceitaImportacao';
import { linhaPareceAgregacaoResumo } from '@/lib/importacao/lote/linhaAgregacaoResumo';
import {
  rendimentoEfetivoParaCard,
  type InterpretacaoEstruturaReceita,
} from '@/lib/importacao/lote/interpretarEstruturaReceita';
import { encontrarNomeSemelhante } from '@/lib/importacao/similaridadeNomes';
import type { DecisaoInsumoAusente, DecisaoProdutoAusente } from '@/lib/importacao/tiposImportacao';
import { homologLog, homologWarn } from '@/lib/importacao/lote/homologImportLog';
import { logPipelineEtapa, logPipelineErro } from '@/lib/importacao/lote/homologPipelineAudit';

export type InsumoCatalogoUnidadeRef = { id: string; unidade_base?: string };

/** Lote: agrupamento por coluna Produto, ou nome da aba quando a coluna não existe. */
export const DEFINICAO_IMPORTACAO_FICHAS_LOTE: DefinicaoTipoImportacao = {
  ...DEFINICAO_IMPORTACAO_FICHAS,
  id: 'fichas-lote',
  titulo: 'Fichas Técnicas (lote)',
  campos: [
    { id: CAMPOS_FICHA.produto, rotulo: 'Produto', obrigatorio: false, opcional: true },
    { id: CAMPOS_FICHA.ingrediente, rotulo: 'Ingrediente', obrigatorio: true },
    { id: CAMPOS_FICHA.quantidade, rotulo: 'Quantidade', obrigatorio: true },
    { id: CAMPOS_FICHA.unidade, rotulo: 'Unidade', obrigatorio: true },
  ],
  sinonimosPorCampo: {
    ...DEFINICAO_IMPORTACAO_FICHAS.sinonimosPorCampo,
    [CAMPOS_FICHA.produto]: [
      'produto',
      'nome do produto',
      'nome produto',
      'receita',
      'prato',
    ],
    [CAMPOS_FICHA.ingrediente]: [
      ...(DEFINICAO_IMPORTACAO_FICHAS.sinonimosPorCampo[CAMPOS_FICHA.ingrediente] ?? []),
    ],
    [CAMPOS_FICHA.quantidade]: [
      'quantidade',
      'quantidade utilizada',
      'qtd',
      'qtde',
      'qtd utilizada',
      'quantidade usada',
      'qtd usada',
      'quantidade na receita',
      'qtd na receita',
      'peso',
      'volume',
      'medida',
    ],
  },
};

function lerValorCampo(
  linha: LinhaFichaLote,
  mapeamento: MapeamentoColunas,
  campoId: string,
): string {
  const col = colunaPorCampo(mapeamento)[campoId];
  if (!col) return '';
  return String(linha.valoresOriginais?.[col] ?? '').trim();
}

function nomeProdutoDaLinha(linha: LinhaFichaLote, mapeamento: MapeamentoColunas): string {
  return (
    linha.registro?.nomeProduto ||
    linha.produtoAusenteNome ||
    lerValorCampo(linha, mapeamento, CAMPOS_FICHA.produto)
  ).trim();
}

function contarIngredientesCard(
  linhas: LinhaFichaLote[],
  mapeamento: MapeamentoColunas,
): number {
  return linhas.filter((l) => {
    if (l.registro?.papelItem === 'embalagem' || l.registro?.papelItem === 'preparo') {
      return false;
    }
    if (l.registro) return true;
    const ing = lerValorCampo(l, mapeamento, CAMPOS_FICHA.ingrediente);
    return ing.length > 0 && !linhaPareceAgregacaoResumo(ing);
  }).length;
}

function contarEmbalagensCard(linhas: LinhaFichaLote[]): number {
  return linhas.filter((l) => l.registro?.papelItem === 'embalagem').length;
}

function mesclarInterpretacoes(
  itens: ItemImportacao[],
  linhas: LinhaFichaLote[],
): InterpretacaoEstruturaReceita | undefined {
  const abas = new Set(
    linhas.map((l) => l.nomeAbaOrigem).filter(Boolean) as string[],
  );
  const candidatos = itens.filter(
    (i) =>
      i.interpretacaoReceita &&
      (!i.nomeAba || abas.size === 0 || abas.has(i.nomeAba)),
  );
  const comInterp = (candidatos.length ? candidatos : itens).filter(
    (i) => i.interpretacaoReceita,
  );
  if (comInterp.length === 0) return undefined;
  return comInterp
    .map((i) => i.interpretacaoReceita!)
    .sort((a, b) => {
      const pa =
        a.rendimento?.confianca === 'alta' ? 2 : a.rendimento?.confianca === 'media' ? 1 : 0;
      const pb =
        b.rendimento?.confianca === 'alta' ? 2 : b.rendimento?.confianca === 'media' ? 1 : 0;
      return pb - pa;
    })[0];
}

function anexarEmbalagensExtrasDaInterpretacao(
  linhas: LinhaFichaLote[],
  interpretacao: InterpretacaoEstruturaReceita | undefined,
  nomeProduto: string,
  ctx: ContextoValidacaoFichasLote,
): LinhaFichaLote[] {
  if (!interpretacao?.embalagensExtras.length) return linhas;
  const porNome = new Map<string, number>();
  linhas.forEach((l, idx) => {
    const chave = normalizarTexto(l.registro?.nomeInsumo ?? '');
    if (chave) porNome.set(chave, idx);
  });
  const extras: LinhaFichaLote[] = [];
  let indice = linhas.reduce((m, l) => Math.max(m, l.indice), -1) + 1;
  const resultado = [...linhas];

  for (const emb of interpretacao.embalagensExtras) {
    if (linhaPareceAgregacaoResumo(emb.nome)) continue;
    const chave = normalizarTexto(emb.nome);
    if (!chave) continue;

    const idxExistente = porNome.get(chave);
    if (idxExistente != null) {
      const atual = resultado[idxExistente]!;
      // Promove linha que chegou sem __secaoFicha (caminho multi-região) para embalagem.
      if (atual.registro && atual.registro.papelItem !== 'embalagem') {
        resultado[idxExistente] = {
          ...atual,
          registro: {
            ...atual.registro,
            papelItem: 'embalagem',
            quantidade:
              atual.registro.quantidade > 0 ? atual.registro.quantidade : emb.quantidade,
            unidade: atual.registro.unidade || emb.unidade,
          },
          valoresOriginais: {
            ...(atual.valoresOriginais ?? {}),
            __secaoFicha: 'embalagens',
          },
        };
      }
      continue;
    }

    const insumoExistente = ctx.insumos.find((i) => normalizarTexto(i.nome) === chave);
    extras.push({
      indice,
      numeroLinhaPlanilha: 0,
      registro: {
        nomeProduto,
        nomeInsumo: emb.nome,
        quantidade: emb.quantidade,
        unidade: emb.unidade,
        papelItem: 'embalagem',
      },
      status: insumoExistente ? 'ok' : 'insumo-nao-encontrado',
      avisos: insumoExistente
        ? []
        : [
            {
              codigo: 'insumo-nao-encontrado',
              mensagem: `Embalagem "${emb.nome}" não cadastrada.`,
            },
          ],
      insumoAusenteNome: insumoExistente ? undefined : emb.nome,
      decisaoInsumoAusente: insumoExistente ? undefined : 'criar',
      insumoSelecionadoId: insumoExistente?.id,
      valoresOriginais: { __secaoFicha: 'embalagens' },
    });
    porNome.set(chave, resultado.length + extras.length - 1);
    indice += 1;
  }
  return extras.length ? [...resultado, ...extras] : resultado;
}

/**
 * Marca componentes que são outras fichas do lote como Base (PREPARO),
 * evitando criar ingrediente comum duplicado.
 */
function marcarReferenciasPreparoNasLinhas(
  linhas: LinhaFichaLote[],
  nomesFichasNorm: Set<string>,
): LinhaFichaLote[] {
  return linhas.map((linha) => {
    const nome =
      linha.registro?.nomeInsumo ||
      linha.insumoAusenteNome ||
      '';
    if (!nome || !componenteEhFichaDoLote(nome, nomesFichasNorm)) return linha;
    if (linha.registro?.papelItem === 'embalagem') return linha;
    return {
      ...linha,
      registro: linha.registro
        ? { ...linha.registro, papelItem: 'preparo' as const }
        : linha.registro,
      insumoAusenteNome: undefined,
      decisaoInsumoAusente: undefined,
      avisos: linha.avisos.filter((a) => a.codigo !== 'insumo-nao-encontrado'),
      status:
        linha.registro && linha.registro.quantidade > 0
          ? ('ok' as const)
          : linha.status,
    };
  });
}

function aplicarClassificacaoNosCards(
  cards: FichaLoteCard[],
  mapeamento: MapeamentoColunas,
  cardsAnteriores?: FichaLoteCard[],
  insumosCatalogo: InsumoCatalogoUnidadeRef[] = [],
): FichaLoteCard[] {
  const confirmacoes: Record<string, TipoReceitaImportacao> = {};
  for (const prev of cardsAnteriores ?? []) {
    if (prev.classificacaoConfirmada) {
      confirmacoes[normalizarTexto(prev.nomeProduto)] = prev.classificacaoConfirmada;
    }
  }
  for (const c of cards) {
    if (c.classificacaoConfirmada) {
      confirmacoes[normalizarTexto(c.nomeProduto)] = c.classificacaoConfirmada;
    }
  }

  const nomesFichasNorm = new Set(cards.map((c) => normalizarTexto(c.nomeProduto)));
  const inputClass = cards.map((c) => ({
    nomeProduto: c.nomeProduto,
    nomesComponentes: c.linhas
      .map((l) => l.registro?.nomeInsumo || l.insumoAusenteNome || '')
      .filter(Boolean),
  }));
  const mapa = classificarTiposReceitaNoLote(inputClass, confirmacoes);

  return cards.map((card) => {
    const chave = normalizarTexto(card.nomeProduto);
    const classificacao = mapa.get(chave);
    const linhas = marcarReferenciasPreparoNasLinhas(card.linhas, nomesFichasNorm);
    const comClass: FichaLoteCard = {
      ...card,
      linhas,
      quantidadeIngredientes: contarIngredientesCard(linhas, mapeamento),
      quantidadeEmbalagens: contarEmbalagensCard(linhas),
      classificacaoReceita: classificacao,
      classificacaoConfirmada:
        card.classificacaoConfirmada ??
        cardsAnteriores?.find((p) => p.id === card.id)?.classificacaoConfirmada,
    };
    return recalcularStatusFicha(comClass, mapeamento, insumosCatalogo);
  });
}

function chaveUnidadeBruta(valor: string): string {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Sugere mapeamento unificado a partir dos cabeçalhos de todas as planilhas.
 */

export function sugerirMapeamentoLoteFichas(itens: ItemImportacao[]): {
  mapeamento: MapeamentoColunas;
  mensagemAssistente: string;
  cabecalhosUniao: string[];
} {
  const cabecalhosUniao: string[] = [];
  for (const item of itens) {
    for (const cab of item.planilha.cabecalhos) {
      if (!cabecalhosUniao.includes(cab)) cabecalhosUniao.push(cab);
    }
  }
  const sugestao = sugerirMapeamentoColunas(cabecalhosUniao, DEFINICAO_IMPORTACAO_FICHAS_LOTE);
  return {
    mapeamento: sugestao.mapeamento,
    mensagemAssistente:
      itens.length > 1
        ? `Analisamos ${itens.length} planilha${itens.length === 1 ? '' : 's'}/aba${itens.length === 1 ? '' : 's'}. As linhas serão agrupadas por produto.`
        : sugestao.mensagemAssistente,
    cabecalhosUniao,
  };
}

function flattenItensParaLinhas(itens: ItemImportacao[]): LinhaFichaLote[] {
  const resultado: LinhaFichaLote[] = [];
  let indiceGlobal = 0;
  for (const item of itens) {
    item.planilha.linhas.forEach((valores, indiceLocal) => {
      resultado.push({
        indice: indiceGlobal,
        registro: null,
        status: 'vazia',
        avisos: [],
        valoresOriginais: valores,
        numeroLinhaPlanilha: indiceLocal + 2,
        nomeAbaOrigem: item.nomeAba,
      });
      indiceGlobal += 1;
    });
  }
  return resultado;
}

export function agruparLinhasPorProduto(
  itens: ItemImportacao[],
  ctx: ContextoValidacaoFichasLote,
): {
  grupos: Map<string, { nomeExibicao: string; linhas: LinhaFichaLote[] }>;
  linhasOrfas: LinhaFichaLote[];
  descartes: DescarteImportacao[];
} {
  const grupos = new Map<string, { nomeExibicao: string; linhas: LinhaFichaLote[] }>();
  const linhasOrfas: LinhaFichaLote[] = [];
  const descartesAcumulados: DescarteImportacao[] = [];
  let indiceGlobal = 0;
  const porItem: Array<Record<string, unknown>> = [];

  homologLog('8. Entrada construirFichasLote → agruparLinhasPorProduto', {
    qtdItens: itens.length,
    nomesProdutos: itens.map((i) => i.nomeAba ?? i.nomeArquivo),
    nomeProdutoSugerido: itens.map((i) => i.nomeProdutoSugerido),
    mapeamentoVazio: Object.values(ctx.mapeamento).every((v) => !v),
    mapeamentoAtivo: Object.entries(ctx.mapeamento)
      .filter(([, v]) => v)
      .map(([k, v]) => `${k}→${v}`),
  });

  for (const item of itens) {
    const temPadrao = Boolean(item.nomeProdutoSugerido?.trim());
    const previewResult = construirPreVisualizacaoFichas({
      linhas: item.planilha.linhas,
      mapeamento: ctx.mapeamento,
      produtos: ctx.produtos,
      insumos: ctx.insumos,
      nomeProdutoPadrao: temPadrao ? item.nomeProdutoSugerido.trim() : undefined,
      semFallbackNomeProduto: !temPadrao,
      nomeAba: item.nomeAba,
    });
    const preview = previewResult.linhas;
    for (const d of previewResult.descartes) {
      descartesAcumulados.push({
        ...d,
        nomeAba: d.nomeAba ?? item.nomeAba,
        nomeProduto: d.nomeProduto || item.nomeProdutoSugerido || undefined,
      });
    }

    let linhasComProduto = 0;
    let linhasSemProduto = 0;
    const retornosNomeProduto: Array<{
      indiceLocal: number;
      nomeProdutoDaLinha: string | null;
      statusPreview: string;
      temRegistro: boolean;
    }> = [];

    preview.forEach((linha, indiceLocal) => {
      const comMeta: LinhaFichaLote = {
        ...linha,
        indice: indiceGlobal,
        numeroLinhaPlanilha: indiceLocal + 2,
        nomeAbaOrigem: item.nomeAba,
      };
      indiceGlobal += 1;

      const bruto = nomeProdutoDaLinha(comMeta, ctx.mapeamento);
      retornosNomeProduto.push({
        indiceLocal,
        nomeProdutoDaLinha: bruto || null,
        statusPreview: String(linha.status),
        temRegistro: Boolean(linha.registro),
      });
      if (!bruto) {
        linhasOrfas.push(comMeta);
        linhasSemProduto += 1;
        return;
      }
      linhasComProduto += 1;
      const norm = normalizarTexto(bruto);
      const existente = grupos.get(norm);
      if (existente) {
        existente.linhas.push(comMeta);
      } else {
        grupos.set(norm, { nomeExibicao: bruto, linhas: [comMeta] });
      }
    });

    porItem.push({
      nome: item.nomeAba ?? item.nomeArquivo,
      nomeProdutoSugerido: item.nomeProdutoSugerido,
      temPadrao,
      semFallbackNomeProduto: !temPadrao,
      qtdLinhasPlanilha: item.planilha.linhas.length,
      qtdPreview: preview.length,
      linhasComProduto,
      linhasSemProduto,
      cabecalhos: item.planilha.cabecalhos,
      retornosNomeProdutoDaLinha: retornosNomeProduto.slice(0, 5),
      amostraVazia:
        preview.length === 0
          ? 'PREVIEW_VAZIO — nomeProdutoDaLinha nem foi chamado (linhas descartadas antes em construirPreVisualizacaoFichas)'
          : null,
    });
  }

  homologLog('8a. Resultado agruparLinhasPorProduto', {
    qtdItensEntrada: itens.length,
    qtdGrupos: grupos.size,
    qtdLinhasOrfas: linhasOrfas.length,
    nomesDosGrupos: [...grupos.values()].map((g) => g.nomeExibicao),
    linhasOrfasAmostra: linhasOrfas.slice(0, 5).map((l) => ({
      aba: l.nomeAbaOrigem,
      status: l.status,
      nomeProdutoDaLinha: nomeProdutoDaLinha(l, ctx.mapeamento) || null,
    })),
    porItem,
  });
  logPipelineEtapa('após agrupamento por produto (preparação da revisão)', {
    qtd: grupos.size,
    nomes: [...grupos.values()].map((g) => g.nomeExibicao),
    descartes: itens
      .filter((_, idx) => {
        const p = porItem[idx] as { qtdPreview?: number } | undefined;
        return (p?.qtdPreview ?? 0) === 0;
      })
      .map((item) => {
        const p = porItem.find((x) => x.nome === (item.nomeAba ?? item.nomeArquivo)) as
          | { qtdLinhasPlanilha?: number; qtdPreview?: number; temPadrao?: boolean }
          | undefined;
        return {
          nome: item.nomeAba ?? item.nomeArquivo,
          regra: 'validarFichas.construirPreVisualizacaoFichas → preview vazio',
          motivo:
            `item tinha ${p?.qtdLinhasPlanilha ?? '?'} linha(s) na planilha mas preview=0 ` +
            `(nomeProdutoSugerido="${item.nomeProdutoSugerido}"; temPadrao=${Boolean(p?.temPadrao)}; ` +
            'linhas descartadas em silêncio se coluna ingrediente não está no mapeamento)',
        };
      }),
    extra: {
      qtdItensEntrada: itens.length,
      qtdLinhasOrfas: linhasOrfas.length,
    },
  });
  if (itens.length > 0 && grupos.size === 0) {
    const previewZerado = porItem.every((p) => (p as { qtdPreview?: number }).qtdPreview === 0);
    homologWarn('8a. ZERO grupos — fichas não viram cards', {
      variavel: 'grupos',
      arquivo: 'fichasLote.ts → agruparLinhasPorProduto',
      linhaCondicao: previewZerado
        ? 'validarFichas.ts → if (!ingredienteBruto) { return; }'
        : 'fichasLote.ts → if (!bruto) { linhasOrfas.push; return; }',
      condicao: previewZerado
        ? 'construirPreVisualizacaoFichas retornou [] para TODOS os itens (descarte silencioso de linhas)'
        : '!nomeProdutoDaLinha(linha) → linhasOrfas',
      causaProvavel: previewZerado
        ? 'mapeamento sem coluna de ingrediente (ou vazio) → if (!ingredienteBruto) return em validarFichas.ts'
        : 'nomeProdutoSugerido vazio E sem coluna Produto no mapeamento / valor vazio',
      porItem,
    });
  }

  return { grupos, linhasOrfas, descartes: descartesAcumulados };
}

function coletarPendencias(
  card: Omit<FichaLoteCard, 'pendencias' | 'status'>,
  mapeamento: MapeamentoColunas,
  insumosCatalogo: InsumoCatalogoUnidadeRef[] = [],
): {
  pendencias: PendenciaFichaLote[];
  status: StatusFichaLote;
} {
  const pendencias: PendenciaFichaLote[] = [];
  const porId = new Map(insumosCatalogo.map((i) => [i.id, i]));

  if (card.decisaoProdutoAusente !== 'ignorar' && !card.produtoEncontrado) {
    if (card.produtoSemelhante && !card.decisaoProdutoAusente) {
      pendencias.push({
        tipo: 'produto-semelhante',
        nome: card.nomeProduto,
        semelhanteId: card.produtoSemelhante.id,
        semelhanteNome: card.produtoSemelhante.nome,
      });
    } else {
      // Decisão "criar"/"selecionar" ainda exige Preparar importação
      pendencias.push({ tipo: 'produto-inexistente', nome: card.nomeProduto });
    }
  }

  const insumosAusentes = new Set<string>();
  for (const linha of card.linhas) {
    if (linha.registro?.papelItem === 'preparo') continue;
    if (linha.insumoAusenteNome) {
      const chave = normalizarTexto(linha.insumoAusenteNome);
      if (!insumosAusentes.has(chave)) {
        insumosAusentes.add(chave);
        const dec = card.decisoesInsumos[chave] ?? {
          decisao: linha.decisaoInsumoAusente ?? 'criar',
          insumoSelecionadoId: linha.insumoSelecionadoId,
        };
        // Enquanto insumoAusenteNome existir, ainda precisa Preparar (exceto ignorar)
        if (dec.decisao !== 'ignorar') {
          const ehEmbalagem = linha.registro?.papelItem === 'embalagem';
          pendencias.push({
            tipo: 'insumo-inexistente',
            nome: linha.insumoAusenteNome,
          });
          void ehEmbalagem;
        }
      }
    }

    // Compatibilidade dimensional: unidade da ficha × unidade-base do catálogo
    if (linha.decisaoInsumoAusente !== 'ignorar' && linha.registro && linha.insumoSelecionadoId) {
      const cat = porId.get(linha.insumoSelecionadoId);
      if (cat?.unidade_base) {
        const nomeItem =
          linha.registro.nomeInsumo || linha.insumoAusenteNome || 'Item';
        const aval = avaliarCompatibilidadeUnidadeFicha({
          nomeItem,
          unidadeUsoFicha: linha.registro.unidade,
          unidadeBaseCatalogo: cat.unidade_base,
        });
        if (!aval.compativel && aval.mensagem) {
          pendencias.push({
            tipo: 'unidade-incompativel',
            mensagem: aval.mensagem,
            nomeItem,
            unidadeUso: String(linha.registro.unidade ?? ''),
            unidadeCatalogo: cat.unidade_base,
            numeroLinha: linha.numeroLinhaPlanilha,
          });
        }
      }
    }

    for (const aviso of linha.avisos) {
      if (aviso.codigo === 'campo-faltando') {
        pendencias.push({
          tipo: 'campo-obrigatorio',
          mensagem: aviso.mensagem,
          numeroLinha: linha.numeroLinhaPlanilha,
        });
      } else if (aviso.codigo === 'valor-invalido') {
        pendencias.push({
          tipo: 'valor-invalido',
          mensagem: aviso.mensagem,
          numeroLinha: linha.numeroLinhaPlanilha,
        });
      } else if (aviso.codigo === 'unidade-desconhecida') {
        const unidadeBruta = lerValorCampo(linha, mapeamento, CAMPOS_FICHA.unidade);
        const chaveU = chaveUnidadeBruta(unidadeBruta);
        if (!card.decisoesUnidades[chaveU]) {
          pendencias.push({
            tipo: 'unidade-desconhecida',
            mensagem: aviso.mensagem,
            unidadeBruta,
            numeroLinha: linha.numeroLinhaPlanilha,
          });
        }
      }
    }
  }
  const vistos = new Set<string>();
  const pendenciasUnicas = pendencias.filter((p) => {
    const key =
      p.tipo === 'produto-inexistente' || p.tipo === 'insumo-inexistente'
        ? `${p.tipo}:${normalizarTexto(p.nome)}`
        : p.tipo === 'produto-semelhante'
          ? `${p.tipo}:${normalizarTexto(p.nome)}:${p.semelhanteId}`
          : p.tipo === 'unidade-desconhecida'
            ? `${p.tipo}:${p.unidadeBruta ?? p.mensagem}`
            : p.tipo === 'unidade-incompativel'
              ? `${p.tipo}:${normalizarTexto(p.nomeItem)}:${p.unidadeUso}:${p.unidadeCatalogo}`
              : `${p.tipo}:${'mensagem' in p ? p.mensagem : ''}:${'numeroLinha' in p ? p.numeroLinha : ''}`;
    if (vistos.has(key)) return false;
    vistos.add(key);
    return true;
  });
  const qtdIngredientes = contarIngredientesCard(card.linhas, mapeamento);
  if (qtdIngredientes === 0) {
    return {
      pendencias: pendenciasUnicas.length
        ? pendenciasUnicas
        : [{ tipo: 'campo-obrigatorio', mensagem: 'Nenhum ingrediente válido nesta ficha.' }],
      status: 'erro',
    };
  }

  if (card.interpretacao || card.rendimentoConfirmado != null) {
    const rend = rendimentoEfetivoParaCard(
      card.interpretacao ?? {
        rendimento: null,
        tempoPreparoMinutos: null,
        modoProducao: 'indefinido',
        custosIndiretosDetectados: [],
        maoDeObraDetectada: false,
        valoresReferencia: [],
        embalagensExtras: [],
      },
      card.rendimentoConfirmado,
    );
    if (rend.precisaConfirmar && rend.valor == null) {
      pendenciasUnicas.push({
        tipo: 'rendimento-ausente',
        mensagem:
          'Como esta receita é produzida? Informe se é uma unidade por receita ou em lote, e o rendimento.',
      });
    } else if (rend.precisaConfirmar && rend.valor != null) {
      pendenciasUnicas.push({
        tipo: 'rendimento-ambiguo',
        mensagem: 'Confirme se este valor é o rendimento da receita.',
        valorSugerido: rend.valor,
      });
    }
  } else if (card.quantidadeEmbalagens > 0) {
    // Embalagens sem rendimento detectado — evidência possível de lote; não assumir 1
    pendenciasUnicas.push({
      tipo: 'rendimento-ausente',
      mensagem:
        'Como esta receita é produzida? Informe se é uma unidade por receita ou em lote, e o rendimento.',
    });
  }

  if (card.classificacaoReceita?.precisaConfirmar && !card.classificacaoConfirmada) {
    pendenciasUnicas.push({
      tipo: 'classificacao-receita',
      mensagem:
        card.classificacaoReceita.confianca === 'media'
          ? 'Esta receita parece ser uma Base para Produção. Confirme a classificação.'
          : 'Como você utiliza esta receita? Produto final ou Base para Produção?',
    });
  }

  if (card.decisaoProdutoAusente === 'ignorar') {
    return { pendencias: pendenciasUnicas, status: 'ignorada' };
  }
  const errosEstruturais = pendenciasUnicas.filter(
    (p) => p.tipo === 'campo-obrigatorio' || p.tipo === 'valor-invalido',
  );
  if (errosEstruturais.length > 0) {
    return { pendencias: pendenciasUnicas, status: 'erro' };
  }

  const linhasComDecisao = aplicarDecisoesNasLinhas(card as FichaLoteCard, mapeamento);
  const algumaImportavel = linhasComDecisao.some((l) => linhaFichaPodeImportar(l));
  const temPendenciaAberta = pendenciasUnicas.some(
    (p) =>
      p.tipo === 'produto-semelhante' ||
      p.tipo === 'produto-inexistente' ||
      p.tipo === 'insumo-inexistente' ||
      p.tipo === 'unidade-desconhecida' ||
      // unidade-incompativel: atenção (não bloqueia status pronta)
      p.tipo === 'rendimento-ausente' ||
      p.tipo === 'rendimento-ambiguo' ||
      p.tipo === 'classificacao-receita',
  );

  if (!algumaImportavel) {
    if (temPendenciaAberta) {
      return { pendencias: pendenciasUnicas, status: 'pendente' };
    }
    return { pendencias: pendenciasUnicas, status: 'erro' };
  }

  if (temPendenciaAberta) {
    return { pendencias: pendenciasUnicas, status: 'pendente' };
  }

  return { pendencias: pendenciasUnicas, status: 'pronta' };
}

function aplicarUnidadeCorrigida(
  linha: LinhaFichaLote,
  mapeamento: MapeamentoColunas,
  decisoesUnidades: Record<string, UnidadeCompra>,
): LinhaFichaLote {
  const unidadeBruta = lerValorCampo(linha, mapeamento, CAMPOS_FICHA.unidade);
  const corrigida =
    decisoesUnidades[chaveUnidadeBruta(unidadeBruta)] ?? parseUnidadeImportacao(unidadeBruta);
  if (!corrigida) return linha;
  const produto = nomeProdutoDaLinha(linha, mapeamento);
  const ingrediente =
    linha.registro?.nomeInsumo ||
    linha.insumoAusenteNome ||
    lerValorCampo(linha, mapeamento, CAMPOS_FICHA.ingrediente);
  const qtdBruta = lerValorCampo(linha, mapeamento, CAMPOS_FICHA.quantidade);
  const quantidade = linha.registro?.quantidade ?? parseNumeroBr(qtdBruta);
  if (!produto || !ingrediente || quantidade == null || quantidade <= 0) {
    return linha;
  }
  const avisosFiltrados = linha.avisos.filter((a) => a.codigo !== 'unidade-desconhecida');
  const registro = {
    nomeProduto: produto,
    nomeInsumo: ingrediente,
    quantidade,
    unidade: corrigida,
    papelItem: linha.registro?.papelItem,
  };
  let status = linha.status;
  if (avisosFiltrados.length === 0) {
    status = 'ok';
  } else if (
    avisosFiltrados.every(
      (a) => a.codigo === 'produto-nao-encontrado' || a.codigo === 'insumo-nao-encontrado',
    )
  ) {
    status = avisosFiltrados.some((a) => a.codigo === 'produto-nao-encontrado')
      ? 'produto-nao-encontrado'
      : 'insumo-nao-encontrado';
  }
  return {
    ...linha,
    registro,
    avisos: avisosFiltrados,
    status,
  };
}

function aplicarDecisoesNasLinhas(
  card: FichaLoteCard,
  mapeamento: MapeamentoColunas,
): LinhaFichaLote[] {
  return card.linhas.map((linha) => {
    let next: LinhaFichaLote = { ...linha };
    if (linha.produtoAusenteNome || !card.produtoEncontrado) {
      if (card.decisaoProdutoAusente === 'selecionar' && card.produtoSelecionadoId) {
        next = {
          ...next,
          decisaoProdutoAusente: 'selecionar',
          duplicadoIdExistente: card.produtoSelecionadoId,
          produtoAusenteNome: undefined,
          avisos: next.avisos.filter((a) => a.codigo !== 'produto-nao-encontrado'),
        };
      } else if (card.decisaoProdutoAusente === 'ignorar') {
        next = { ...next, decisaoProdutoAusente: 'ignorar' };
      } else if (!card.produtoEncontrado) {
        next = {
          ...next,
          decisaoProdutoAusente: card.decisaoProdutoAusente ?? 'criar',
        };
      }
    }
    // Aplica decisão por nome do item (ausente OU já no registro).
    // Evita perder vínculo de embalagem quando ausenteNome foi limpo sem ID na linha.
    const chaveInsumo = normalizarTexto(
      linha.insumoAusenteNome || linha.registro?.nomeInsumo || '',
    );
    const dec = chaveInsumo ? card.decisoesInsumos[chaveInsumo] : undefined;
    if (dec) {
      next = {
        ...next,
        decisaoInsumoAusente: dec.decisao,
        insumoSelecionadoId: dec.insumoSelecionadoId ?? linha.insumoSelecionadoId,
      };
      if (dec.decisao === 'selecionar' && (dec.insumoSelecionadoId || next.insumoSelecionadoId)) {
        next = {
          ...next,
          insumoAusenteNome: undefined,
          avisos: next.avisos.filter((a) => a.codigo !== 'insumo-nao-encontrado'),
        };
      } else if (dec.decisao === 'ignorar') {
        next = { ...next, decisaoInsumoAusente: 'ignorar' };
      }
    } else if (linha.insumoAusenteNome) {
      next = {
        ...next,
        decisaoInsumoAusente: linha.decisaoInsumoAusente ?? 'criar',
      };
    }
    // Recalcula status após aplicar decisões
    if (!next.produtoAusenteNome && !next.insumoAusenteNome) {
      const estruturais = next.avisos.filter(
        (a) =>
          a.codigo === 'campo-faltando' ||
          a.codigo === 'valor-invalido' ||
          a.codigo === 'unidade-desconhecida',
      );
      if (estruturais.length === 0 && next.registro && next.registro.quantidade > 0) {
        next = { ...next, status: 'ok', avisos: estruturais };
      }
    }
    next = aplicarUnidadeCorrigida(next, mapeamento, card.decisoesUnidades);
    return next;
  });
}

function construirCardDeGrupo(
  chaveNorm: string,
  nomeExibicao: string,
  linhasEntrada: LinhaFichaLote[],
  ctx: ContextoValidacaoFichasLote,
  itens: ItemImportacao[],
  decisoesPrevias?: Pick<
    FichaLoteCard,
    | 'decisaoProdutoAusente'
    | 'decisoesInsumos'
    | 'decisoesUnidades'
    | 'produtoSelecionadoId'
    | 'rendimentoConfirmado'
    | 'tempoPreparoConfirmado'
    | 'classificacaoConfirmada'
  >,
): FichaLoteCard {
  const interpretacao = mesclarInterpretacoes(itens, linhasEntrada);
  const linhas = anexarEmbalagensExtrasDaInterpretacao(
    linhasEntrada,
    interpretacao,
    nomeExibicao,
    ctx,
  );
  const produtoExistente = ctx.produtos.find(
    (p) => normalizarTexto(p.nome) === chaveNorm,
  );
  const produtoSemelhante = produtoExistente
    ? undefined
    : encontrarNomeSemelhante(nomeExibicao, ctx.produtos);
  const origensAbas = [
    ...new Set(linhas.map((l) => l.nomeAbaOrigem).filter(Boolean) as string[]),
  ];
  const nomeArquivo = itens[0]?.nomeArquivo ?? '';
  const decisoesInsumos = { ...(decisoesPrevias?.decisoesInsumos ?? {}) };
  for (const linha of linhas) {
    if (!linha.insumoAusenteNome) continue;
    if (linha.registro?.papelItem === 'preparo') continue;
    const chave = normalizarTexto(linha.insumoAusenteNome);
    const auto = decidirInsumoAusente(linha.insumoAusenteNome, ctx.insumos);
    const prev = decisoesInsumos[chave];
    // Rematch: catálogo novo tem prioridade sobre decisão "criar" antiga
    if (!prev) {
      decisoesInsumos[chave] = auto;
    } else if (
      auto.decisao === 'selecionar' &&
      auto.insumoSelecionadoId &&
      (prev.decisao === 'criar' || !prev.insumoSelecionadoId)
    ) {
      decisoesInsumos[chave] = auto;
    }
  }

  let decisaoProduto = decisoesPrevias?.decisaoProdutoAusente;
  let produtoSelecionadoId = decisoesPrevias?.produtoSelecionadoId;
  if (produtoExistente) {
    decisaoProduto = undefined;
    produtoSelecionadoId = undefined;
  } else if (produtoSemelhante) {
    decisaoProduto = decisoesPrevias?.decisaoProdutoAusente;
    if (decisaoProduto === 'selecionar' && !produtoSelecionadoId) {
      produtoSelecionadoId = produtoSemelhante.id;
    }
  } else {
    decisaoProduto = decisoesPrevias?.decisaoProdutoAusente ?? 'criar';
  }

  const rendimentoConfirmado = decisoesPrevias?.rendimentoConfirmado;
  const tempoPreparoConfirmado =
    decisoesPrevias?.tempoPreparoConfirmado ??
    (interpretacao?.tempoPreparoMinutos &&
    interpretacao.tempoPreparoMinutos.confianca !== 'baixa'
      ? interpretacao.tempoPreparoMinutos.valor
      : null);

  const base: Omit<FichaLoteCard, 'pendencias' | 'status'> = {
    id: `ficha-${chaveNorm}`,
    itemId: chaveNorm,
    nomeProduto: nomeExibicao,
    nomeArquivo,
    origensAbas,
    linhas,
    quantidadeIngredientes: contarIngredientesCard(linhas, ctx.mapeamento),
    quantidadeEmbalagens: contarEmbalagensCard(linhas),
    produtoEncontrado: !!produtoExistente,
    produtoIdExistente: produtoExistente?.id,
    produtoSemelhante,
    produtoSelecionadoId,
    decisaoProdutoAusente: decisaoProduto,
    decisoesInsumos,
    decisoesUnidades: { ...(decisoesPrevias?.decisoesUnidades ?? {}) },
    interpretacao,
    rendimentoConfirmado,
    tempoPreparoConfirmado,
    classificacaoConfirmada: decisoesPrevias?.classificacaoConfirmada,
  };
  const comLinhas = { ...base, linhas: aplicarDecisoesNasLinhas(base as FichaLoteCard, ctx.mapeamento) };
  const { pendencias, status } = coletarPendencias(comLinhas, ctx.mapeamento, ctx.insumos);
  return { ...comLinhas, pendencias, status };
}

export function construirFichasLote(
  itens: ItemImportacao[],
  ctx: ContextoValidacaoFichasLote,
  cardsAnteriores?: FichaLoteCard[],
): ResultadoConstrucaoFichasLote {
  try {
    logPipelineEtapa('antes de preparar revisão (construirFichasLote ENTRADA)', {
      qtd: itens.length,
      nomes: itens.map((i) => i.nomeAba ?? i.nomeArquivo),
      extra: {
        nomeProdutoSugerido: itens.map((i) => i.nomeProdutoSugerido),
        qtdCardsAnteriores: cardsAnteriores?.length ?? 0,
        mapeamentoKeys: Object.keys(ctx.mapeamento).filter((k) => ctx.mapeamento[k]),
        mapeamentoVazio: Object.values(ctx.mapeamento).every((v) => !v),
      },
    });
    homologLog('8a. construirFichasLote ENTRADA', {
      qtdItens: itens.length,
      nomesItens: itens.map((i) => i.nomeAba ?? i.nomeArquivo),
      nomeProdutoSugerido: itens.map((i) => i.nomeProdutoSugerido),
      qtdCardsAnteriores: cardsAnteriores?.length ?? 0,
      mapeamentoKeys: Object.keys(ctx.mapeamento).filter((k) => ctx.mapeamento[k]),
    });
    const anteriores = new Map((cardsAnteriores ?? []).map((c) => [c.id, c]));
    const { grupos, linhasOrfas, descartes } = agruparLinhasPorProduto(itens, ctx);
    let cards = [...grupos.entries()].map(([chaveNorm, grupo]) => {
      const prev = anteriores.get(`ficha-${chaveNorm}`);
      return construirCardDeGrupo(
        chaveNorm,
        grupo.nomeExibicao,
        grupo.linhas,
        ctx,
        itens,
        prev
          ? {
              decisaoProdutoAusente: prev.decisaoProdutoAusente,
              decisoesInsumos: prev.decisoesInsumos,
              decisoesUnidades: prev.decisoesUnidades,
              produtoSelecionadoId: prev.produtoSelecionadoId,
              rendimentoConfirmado: prev.rendimentoConfirmado,
              tempoPreparoConfirmado: prev.tempoPreparoConfirmado,
              classificacaoConfirmada: prev.classificacaoConfirmada,
            }
          : undefined,
      );
    });
    cards = aplicarClassificacaoNosCards(cards, ctx.mapeamento, cardsAnteriores, ctx.insumos);
    cards.sort((a, b) => a.nomeProduto.localeCompare(b.nomeProduto, 'pt-BR'));
    homologLog('8b. Cards criados (construirFichasLote SAÍDA)', {
      qtdItensEntrada: itens.length,
      qtdGrupos: grupos.size,
      qtdCards: cards.length,
      nomesCards: cards.map((c) => c.nomeProduto),
      qtdLinhasOrfas: linhasOrfas.length,
    });
    logPipelineEtapa('quantidade enviada para a UI (cards da revisão)', {
      qtd: cards.length,
      nomes: cards.map((c) => c.nomeProduto),
      descartes:
        itens.length > 0 && cards.length === 0
          ? itens.map((i) => ({
              nome: i.nomeAba ?? i.nomeArquivo,
              regra: 'construirFichasLote → grupos.size === 0',
              motivo:
                'ficha detectada em itensLote mas nenhuma linha sobreviveu à validação/agrupamento',
            }))
          : [],
      extra: {
        qtdItensEntrada: itens.length,
        qtdLinhasOrfas: linhasOrfas.length,
      },
    });
    if (itens.length > 0 && cards.length === 0) {
      homologWarn('8b. ZERO cards com itens>0 — ponto em que a revisão fica vazia', {
        variavel: 'cards',
        arquivo: 'fichasLote.ts → construirFichasLote',
        condicao: 'grupos.size === 0 após agruparLinhasPorProduto',
      });
    }
    return { cards, linhasOrfas, descartes };
  } catch (err) {
    logPipelineErro('construirFichasLote', err);
    throw err;
  }
}

export function recalcularStatusFicha(
  card: FichaLoteCard,
  mapeamento: MapeamentoColunas,
  insumosCatalogo: InsumoCatalogoUnidadeRef[] = [],
): FichaLoteCard {
  const comLinhas = {
    ...card,
    linhas: aplicarDecisoesNasLinhas(card, mapeamento),
    quantidadeIngredientes: contarIngredientesCard(card.linhas, mapeamento),
  };
  const { pendencias, status } = coletarPendencias(comLinhas, mapeamento, insumosCatalogo);
  return { ...comLinhas, pendencias, status };
}

export function fichaLoteEstaPronta(card: FichaLoteCard): boolean {
  if (card.status === 'ignorada' || card.decisaoProdutoAusente === 'ignorar') return false;
  if (card.status === 'erro') return false;
  if (card.pendencias.some((p) => p.tipo === 'rendimento-ausente' || p.tipo === 'rendimento-ambiguo')) {
    return false;
  }
  if (card.pendencias.some((p) => p.tipo === 'classificacao-receita')) {
    return false;
  }
  // NÃO confiar só em status==='pronta' — revalida vínculos (evita importar sem embalagens).
  const errosEstruturais = card.pendencias.some(
    (p) => p.tipo === 'campo-obrigatorio' || p.tipo === 'valor-invalido',
  );
  if (errosEstruturais) return false;
  const unidadesPendentes = card.pendencias.filter((p) => p.tipo === 'unidade-desconhecida');
  if (unidadesPendentes.length > 0) return false;
  if (!card.produtoEncontrado) return false;
  if (card.linhas.some((l) => l.insumoAusenteNome && l.decisaoInsumoAusente !== 'ignorar')) {
    return false;
  }
  if (card.pendencias.some((p) => p.tipo === 'produto-semelhante')) return false;
  for (const [chave, dec] of Object.entries(card.decisoesInsumos)) {
    if (!dec) continue;
    if (dec.decisao === 'selecionar' && !dec.insumoSelecionadoId) return false;
    void chave;
  }
  // Embalagens confirmadas na ficha precisam de vínculo antes de importar
  for (const l of card.linhas) {
    if (l.registro?.papelItem !== 'embalagem') continue;
    if (l.decisaoInsumoAusente === 'ignorar') continue;
    const chave = normalizarTexto(l.insumoAusenteNome || l.registro.nomeInsumo || '');
    const dec = chave ? card.decisoesInsumos[chave] : undefined;
    if (dec?.decisao === 'ignorar') continue;
    const id =
      l.insumoSelecionadoId ??
      (dec?.decisao === 'selecionar' ? dec.insumoSelecionadoId : undefined);
    if (!id) return false;
  }
  if (card.interpretacao || card.rendimentoConfirmado != null) {
    const rend = rendimentoEfetivoParaCard(
      card.interpretacao ?? {
        rendimento: null,
        tempoPreparoMinutos: null,
        modoProducao: 'indefinido',
        custosIndiretosDetectados: [],
        maoDeObraDetectada: false,
        valoresReferencia: [],
        embalagensExtras: [],
      },
      card.rendimentoConfirmado,
    );
    if (rend.precisaConfirmar || rend.valor == null || rend.valor <= 0) return false;
  }
  return card.linhas.some((l) => {
    if (l.decisaoInsumoAusente === 'ignorar') return false;
    return linhaFichaPodeImportar(l);
  });
}

/** Há fichas com decisões prontas para a etapa "Preparar importação". */
export function fichaLotePodePreparar(
  card: FichaLoteCard,
  mapeamento: MapeamentoColunas,
): boolean {
  if (card.status === 'erro' || card.status === 'ignorada') return false;
  return aplicarDecisoesNasLinhas(card, mapeamento).some(linhaFichaPodePreparar);
}

export type AcaoLoteFichas =
  | { tipo: 'criar-todos-produtos' }
  | { tipo: 'criar-todos-insumos' }
  | { tipo: 'ignorar-todos-insumos-ausentes' }
  | { tipo: 'resolver-iguais-criar' };

export type InsumoRefLote = { id: string; nome: string; unidade_base?: string };

/** Exact match ou nome semelhante → reutilizar; senão criar. */
export function decidirInsumoAusente(
  nomeAusente: string,
  insumos: InsumoRefLote[],
): { decisao: DecisaoInsumoAusente; insumoSelecionadoId?: string } {
  const chave = normalizarTexto(nomeAusente);
  const exato = insumos.find((i) => normalizarTexto(i.nome) === chave);
  if (exato) {
    return { decisao: 'selecionar', insumoSelecionadoId: exato.id };
  }
  const semelhante = encontrarNomeSemelhante(nomeAusente, insumos);
  if (semelhante) {
    return { decisao: 'selecionar', insumoSelecionadoId: semelhante.id };
  }
  return { decisao: 'criar' };
}

function nomesInsumosAusentesNoCard(card: FichaLoteCard): string[] {
  const vistos = new Set<string>();
  const nomes: string[] = [];
  for (const linha of card.linhas) {
    if (!linha.insumoAusenteNome) continue;
    const chave = normalizarTexto(linha.insumoAusenteNome);
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    nomes.push(linha.insumoAusenteNome);
  }
  return nomes;
}

export function descreverAcaoLoteFichas(
  cards: FichaLoteCard[],
  acao: AcaoLoteFichas,
): string {
  const impacto = contarImpactoAcaoLoteFichas(cards, acao);
  if (acao.tipo === 'ignorar-todos-insumos-ausentes') {
    return `Serão ignorados ${impacto.quantidade} ingrediente${impacto.quantidade === 1 ? '' : 's'} ausente${impacto.quantidade === 1 ? '' : 's'}.`;
  }
  if (impacto.quantidade === 0) return 'Nenhuma pendência será alterada.';
  if (acao.tipo === 'criar-todos-produtos') {
    return `Serão criados ${impacto.quantidade} produto${impacto.quantidade === 1 ? '' : 's'} inexistentes no cadastro.`;
  }
  if (acao.tipo === 'criar-todos-insumos') {
    return `Serão vinculados ${impacto.quantidade} item${impacto.quantidade === 1 ? '' : 's'} já reconhecidos no catálogo (existentes/semelhantes). Itens novos continuam pendentes para cadastro com dados de compra.`;
  }
  // resolver-iguais-criar
  const detalhe = listarItensAfetadosAcaoLote(cards, acao);
  const partes: string[] = [];
  if (detalhe.produtos.length > 0) {
    partes.push(
      `${detalhe.produtos.length} produto${detalhe.produtos.length === 1 ? '' : 's'} serão criados`,
    );
  }
  if (detalhe.insumosVinculo.length > 0) {
    partes.push(
      `${detalhe.insumosVinculo.length} item${detalhe.insumosVinculo.length === 1 ? '' : 's'} serão vinculados ao catálogo`,
    );
  }
  if (partes.length === 0) {
    return `Serão resolvidas ${impacto.quantidade} pendência${impacto.quantidade === 1 ? '' : 's'}.`;
  }
  return `${partes.join('. ')}. Itens sem cadastro completo de compra continuam pendentes.`;
}

/** Nomes afetados pela ação em lote — para o modal de confirmação. */
export function listarItensAfetadosAcaoLote(
  cards: FichaLoteCard[],
  acao: AcaoLoteFichas,
): { produtos: string[]; insumosVinculo: string[] } {
  const produtos: string[] = [];
  const insumosVinculo: string[] = [];
  const vistosProd = new Set<string>();
  const vistosIns = new Set<string>();

  for (const card of cards) {
    if (
      (acao.tipo === 'criar-todos-produtos' || acao.tipo === 'resolver-iguais-criar') &&
      !card.produtoEncontrado &&
      !card.produtoSemelhante
    ) {
      const chave = normalizarTexto(card.nomeProduto);
      if (chave && !vistosProd.has(chave)) {
        vistosProd.add(chave);
        produtos.push(card.nomeProduto);
      }
    }
    if (
      acao.tipo === 'criar-todos-insumos' ||
      acao.tipo === 'resolver-iguais-criar' ||
      acao.tipo === 'ignorar-todos-insumos-ausentes'
    ) {
      for (const nome of nomesInsumosAusentesNoCard(card)) {
        const chave = normalizarTexto(nome);
        if (!chave || vistosIns.has(chave)) continue;
        vistosIns.add(chave);
        insumosVinculo.push(nome);
      }
    }
  }
  return { produtos, insumosVinculo };
}

/** Contagem para exibir nas ações em lote da revisão (esconde ações sem efeito). */
export function contarImpactoAcaoLoteFichas(
  cards: FichaLoteCard[],
  acao: AcaoLoteFichas,
): { quantidade: number; unidade: 'produtos' | 'ingredientes' | 'pendencias' } {
  let produtos = 0;
  let insumos = 0;
  for (const card of cards) {
    if (
      (acao.tipo === 'criar-todos-produtos' || acao.tipo === 'resolver-iguais-criar') &&
      !card.produtoEncontrado &&
      !card.produtoSemelhante
    ) {
      produtos += 1;
    }
    if (
      acao.tipo === 'criar-todos-insumos' ||
      acao.tipo === 'ignorar-todos-insumos-ausentes' ||
      acao.tipo === 'resolver-iguais-criar'
    ) {
      insumos += nomesInsumosAusentesNoCard(card).length;
    }
  }
  if (acao.tipo === 'criar-todos-produtos') {
    return { quantidade: produtos, unidade: 'produtos' };
  }
  if (acao.tipo === 'criar-todos-insumos' || acao.tipo === 'ignorar-todos-insumos-ausentes') {
    return { quantidade: insumos, unidade: 'ingredientes' };
  }
  return { quantidade: produtos + insumos, unidade: 'pendencias' };
}

export type AcaoLoteDisponivel = {
  acao: AcaoLoteFichas;
  quantidade: number;
  rotulo: string;
  /** Ignorar não recebe protagonismo de CTA recomendado. */
  protagonismo: 'primaria' | 'util' | 'secundaria';
};

const ACOES_LOTE_ORDEM: Array<{
  acao: AcaoLoteFichas;
  rotuloBase: string;
  protagonismo: AcaoLoteDisponivel['protagonismo'];
}> = [
  {
    acao: { tipo: 'criar-todos-produtos' },
    rotuloBase: 'Criar produtos inexistentes',
    protagonismo: 'primaria',
  },
  {
    acao: { tipo: 'criar-todos-insumos' },
    rotuloBase: 'Vincular ingredientes reconhecidos',
    protagonismo: 'primaria',
  },
  {
    acao: { tipo: 'resolver-iguais-criar' },
    rotuloBase: 'Resolver pendências iguais',
    protagonismo: 'util',
  },
  {
    acao: { tipo: 'ignorar-todos-insumos-ausentes' },
    rotuloBase: 'Ignorar ingredientes ausentes',
    protagonismo: 'secundaria',
  },
];

export function listarAcoesLoteDisponiveis(cards: FichaLoteCard[]): AcaoLoteDisponivel[] {
  const resultado: AcaoLoteDisponivel[] = [];
  for (const def of ACOES_LOTE_ORDEM) {
    const { quantidade, unidade } = contarImpactoAcaoLoteFichas(cards, def.acao);
    if (quantidade <= 0) continue;
    const sufixo =
      unidade === 'produtos'
        ? `${quantidade} produto${quantidade === 1 ? '' : 's'}`
        : unidade === 'ingredientes'
          ? `${quantidade} ingrediente${quantidade === 1 ? '' : 's'}`
          : `${quantidade} ocorrência${quantidade === 1 ? '' : 's'}`;
    resultado.push({
      acao: def.acao,
      quantidade,
      rotulo: `${def.rotuloBase} — ${sufixo}`,
      protagonismo: def.protagonismo,
    });
  }
  // Apenas a primeira ação primaria recebe destaque de CTA; demais primárias viram úteis.
  let primariaUsada = false;
  return resultado.map((item) => {
    if (item.protagonismo !== 'primaria') return item;
    if (!primariaUsada) {
      primariaUsada = true;
      return item;
    }
    return { ...item, protagonismo: 'util' };
  });
}

/** Aplica decisões em lote e recalcula status. */
export function aplicarAcaoLoteFichas(
  cards: FichaLoteCard[],
  acao: AcaoLoteFichas,
  mapeamento: MapeamentoColunas,
  insumosExistentes: InsumoRefLote[] = [],
): FichaLoteCard[] {
  return cards.map((card) => {
    let next = { ...card, decisoesInsumos: { ...card.decisoesInsumos } };
    if (acao.tipo === 'criar-todos-produtos' || acao.tipo === 'resolver-iguais-criar') {
      // Só auto-resolve inexistentes; semelhantes exigem confirmação individual
      if (!next.produtoEncontrado && !next.produtoSemelhante) {
        next.decisaoProdutoAusente = 'criar' as DecisaoProdutoAusente;
      }
    }
    if (acao.tipo === 'criar-todos-insumos' || acao.tipo === 'resolver-iguais-criar') {
      for (const nome of nomesInsumosAusentesNoCard(next)) {
        const chave = normalizarTexto(nome);
        next.decisoesInsumos[chave] = decidirInsumoAusente(nome, insumosExistentes);
      }
    }
    if (acao.tipo === 'ignorar-todos-insumos-ausentes') {
      for (const nome of nomesInsumosAusentesNoCard(next)) {
        const chave = normalizarTexto(nome);
        next.decisoesInsumos[chave] = { decisao: 'ignorar' };
      }
    }
    return recalcularStatusFicha(next, mapeamento, insumosExistentes);
  });
}

export function contagemFichasLote(cards: FichaLoteCard[]) {
  const prontas = cards.filter((c) => fichaLoteEstaPronta(c));
  const erros = cards.filter((c) => c.status === 'erro');
  const ignoradas = cards.filter((c) => c.status === 'ignorada');
  const pendentes = cards.filter(
    (c) => !fichaLoteEstaPronta(c) && c.status !== 'erro' && c.status !== 'ignorada',
  );
  return {
    total: cards.length,
    prontas: prontas.length,
    pendentes: pendentes.length,
    erros: erros.length,
    ignoradas: ignoradas.length,
    ingredientes: cards.reduce((acc, c) => acc + c.quantidadeIngredientes, 0),
  };
}

export { aplicarDecisoesNasLinhas, chaveUnidadeBruta, parseUnidadeImportacao };
