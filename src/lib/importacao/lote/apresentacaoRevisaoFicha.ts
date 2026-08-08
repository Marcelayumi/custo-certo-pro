/**
 * Apresentação amigável da Revisão de fichas em lote.
 * Não altera regras de negócio — apenas interpreta o card para a UI.
 */

import { colunaPorCampo } from '@/lib/importacao/mapeamentoColunas';
import {
  fichaLoteEstaPronta,
  type FichaLoteCard,
} from '@/lib/importacao/lote/fichasLote';
import type { LinhaFichaLote, PendenciaFichaLote } from '@/lib/importacao/lote/tiposLote';
import {
  classificarLinhaIngrediente,
  type InsumoCompraRef,
  type StatusIngredienteRevisao,
} from '@/lib/importacao/lote/statusIngredienteRevisao';
import type { MapeamentoColunas } from '@/lib/importacao/tiposImportacao';
import { CAMPOS_FICHA } from '@/lib/importacao/tipos/fichas';
import { normalizarTexto } from '@/lib/importacao/texto';
import { identidadeLinhaFicha, linhaFichaAguardandoCriacao } from '@/lib/importacao/validarFichas';

export type NivelSituacao = 'ok' | 'atencao' | 'bloqueio';

export type BadgeRevisaoFicha =
  | 'pronta'
  | 'aguardando-criacao'
  | 'aguardando-confirmacao'
  | 'unidade-invalida'
  | 'quantidade-invalida'
  | 'produto-nao-identificado'
  | 'ingrediente-nao-identificado'
  | 'campo-faltando'
  | 'ignorada';

export type ItemSituacaoRevisao = {
  nivel: NivelSituacao;
  texto: string;
  /** Pendência obrigatória vs recomendação inteligente. Info/ok = contexto. */
  natureza?: 'pendencia' | 'recomendacao' | 'info';
};

export type ContextoLinhaRevisao = {
  ingrediente: string;
  quantidade: string;
  unidade: string;
  preco?: string;
  numeroLinha?: number;
};

export type CartaoPendenciaRevisao = {
  id: string;
  nivel: 'atencao' | 'bloqueio';
  tipo: 'unidade' | 'unidade-incompativel' | 'quantidade' | 'campo' | 'produto-semelhante' | 'insumo-criar';
  /** Nome do ingrediente (ou produto, quando aplicável). */
  titulo: string;
  /** Frase curta do problema (headline da ação). */
  resumo: string;
  /** Explicação do que aconteceu (UX). */
  explicacao?: string;
  /** Impacto para o usuário (UX). */
  impacto?: string;
  /** Onde revisar após a importação (UX). */
  ondeResolver?: string[];
  /** Recomendação pós-importação (substitui "Esperávamos"). */
  recomendacaoPosImportacao?: {
    titulo: string;
    texto: string;
  };
  valorEncontrado?: string;
  coluna?: string;
  /** @deprecated Preferir recomendacaoPosImportacao — mantido para outros tipos. */
  esperado?: string;
  contexto: ContextoLinhaRevisao;
  unidadeBruta?: string;
  indiceLinha?: number;
  nomeInsumo?: string;
};

/** Textos de apresentação da ação de unidade incompatível (só UX). */
export function textosAcaoUnidadeIncompativel(input: {
  nomeItem: string;
  ehEmbalagem: boolean;
}): Pick<
  CartaoPendenciaRevisao,
  'resumo' | 'explicacao' | 'impacto' | 'ondeResolver' | 'recomendacaoPosImportacao'
> {
  const rotulo = input.ehEmbalagem ? 'embalagem' : 'ingrediente';
  return {
    resumo: input.ehEmbalagem
      ? `Verifique a unidade utilizada pela embalagem "${input.nomeItem}".`
      : `Verifique a unidade utilizada pelo ingrediente "${input.nomeItem}".`,
    explicacao:
      'Verificamos que a unidade utilizada nesta ficha é diferente da unidade cadastrada para este ' +
      `${rotulo}.`,
    impacto:
      'A importação poderá continuar normalmente, porém o custo deste item permanecerá pendente até que essa informação seja revisada.',
    ondeResolver: input.ehEmbalagem
      ? [
          'Ficha Técnica → Embalagens da receita',
          'Ingredientes → Cadastro da embalagem',
        ]
      : [
          'Ficha Técnica → Itens da receita',
          'Ingredientes → Cadastro do ingrediente',
        ],
    recomendacaoPosImportacao: {
      titulo: 'Recomendação após a importação',
      texto:
        `Revise a unidade cadastrada para est${input.ehEmbalagem ? 'a embalagem' : 'e ingrediente'}. ` +
        'O CustoCerto não converte automaticamente unidades de naturezas diferentes ' +
        '(ex.: unidade, peso, volume ou comprimento), evitando cálculos incorretos.',
    },
  };
}

export type IngredienteOkRevisao = {
  indice: number;
  nome: string;
  quantidade: string;
  unidade: string;
  /** Pronto = compra completa; incompleto = identificado sem dados de compra. */
  status: Extract<StatusIngredienteRevisao, 'pronto' | 'identificado-incompleto'>;
};

export type ApresentacaoCardRevisao = {
  badge: BadgeRevisaoFicha;
  rotuloBadge: string;
  /** Resumo único do card (substitui Situação + Informações). */
  resumo: ItemSituacaoRevisao[];
  /** Subconjunto obrigatório do resumo (sem duplicar recomendações). */
  resumoPendencias: ItemSituacaoRevisao[];
  /** Subconjunto de recomendações do resumo. */
  resumoRecomendacoes: ItemSituacaoRevisao[];
  cartoesPendencia: CartaoPendenciaRevisao[];
  /** Ingredientes sem erro estrutural e sem "não encontrado" (podem ser prontos ou incompletos). */
  ingredientesOk: IngredienteOkRevisao[];
  qtdProntos: number;
  qtdIdentificadosIncompletos: number;
  /** @deprecated Use qtdProntos — mantido para compatibilidade de testes legados. */
  qtdReconhecidos: number;
  precisaConfirmarProduto: boolean;
  produtoSemelhanteNome?: string;
  produtoSeraCriado: boolean;
  insumosParaCriar: string[];
};

const ROTULO_BADGE: Record<BadgeRevisaoFicha, string> = {
  pronta: 'Pronta para importar',
  'aguardando-criacao': 'Cadastro pendente',
  'aguardando-confirmacao': 'Aguardando confirmação',
  'unidade-invalida': 'Unidade precisa de revisão',
  'quantidade-invalida': 'Quantidade inválida',
  'produto-nao-identificado': 'Produto não identificado',
  'ingrediente-nao-identificado': 'Ingrediente não identificado',
  'campo-faltando': 'Informação incompleta',
  ignorada: 'Ignorada',
};

/** Contagem de ações obrigatórias visíveis no card. */
export function contarAcoesObrigatoriasRevisao(ap: {
  resumoPendencias: ItemSituacaoRevisao[];
}): number {
  return ap.resumoPendencias.length;
}

/** Rótulo orientado à ação — nunca "Pronta" se houver ação obrigatória. */
export function rotuloBadgeComAcoes(
  badge: BadgeRevisaoFicha,
  nAcoesObrigatorias: number,
): string {
  if (badge === 'pronta') return ROTULO_BADGE.pronta;
  if (badge === 'ignorada') return ROTULO_BADGE.ignorada;
  if (nAcoesObrigatorias === 1) return '1 ação necessária';
  if (nAcoesObrigatorias > 1) return `${nAcoesObrigatorias} ações necessárias`;
  if (badge === 'aguardando-confirmacao') return 'Aguardando confirmação';
  return 'Revisão pendente';
}

/** Título expandido coerente com o estado real. */
export function tituloSituacaoFichaRevisao(input: {
  visualmentePronta: boolean;
  nAcoesObrigatorias: number;
}): string {
  if (input.visualmentePronta) return 'Tudo certo nesta ficha.';
  if (input.nAcoesObrigatorias === 1) {
    return 'Esta ficha precisa apenas de uma confirmação.';
  }
  if (input.nAcoesObrigatorias > 1) {
    return 'Quase pronta para importar.';
  }
  return 'Revisão pendente nesta ficha.';
}

function lerCampoLinha(
  linha: LinhaFichaLote,
  mapeamento: MapeamentoColunas,
  campoId: string,
): string {
  const porCampo = colunaPorCampo(mapeamento);
  const col = porCampo[campoId];
  if (!col) return '';
  return String(linha.valoresOriginais[col] ?? '').trim();
}

function lerPrecoLinha(linha: LinhaFichaLote): string | undefined {
  for (const [col, val] of Object.entries(linha.valoresOriginais)) {
    if (/preco|preço|valor|custo/i.test(col) && String(val ?? '').trim()) {
      return String(val).trim();
    }
  }
  return undefined;
}

function contextoDaLinha(
  linha: LinhaFichaLote,
  mapeamento: MapeamentoColunas,
): ContextoLinhaRevisao {
  const { nomeInsumo } = identidadeLinhaFicha(linha);
  const qtdBruta = lerCampoLinha(linha, mapeamento, CAMPOS_FICHA.quantidade);
  const undBruta = lerCampoLinha(linha, mapeamento, CAMPOS_FICHA.unidade);
  return {
    ingrediente: nomeInsumo || lerCampoLinha(linha, mapeamento, CAMPOS_FICHA.ingrediente) || '—',
    quantidade:
      qtdBruta ||
      (linha.registro ? String(linha.registro.quantidade) : '—'),
    unidade: undBruta || (linha.registro ? linha.registro.unidade : '—'),
    preco: lerPrecoLinha(linha),
    numeroLinha: linha.numeroLinhaPlanilha,
  };
}

function mensagemPareceQuantidade(mensagem: string): boolean {
  return /quantidade/i.test(mensagem);
}

function mensagemPareceProduto(mensagem: string): boolean {
  return /produto/i.test(mensagem);
}

function mensagemPareceIngrediente(mensagem: string): boolean {
  return /ingrediente/i.test(mensagem);
}

function linhaTemAviso(
  linha: LinhaFichaLote,
  codigo: string,
): boolean {
  return linha.avisos.some((a) => a.codigo === codigo);
}

export function rotuloBadgeRevisao(badge: BadgeRevisaoFicha): string {
  return ROTULO_BADGE[badge];
}

export function classeBadgeRevisao(badge: BadgeRevisaoFicha): string {
  switch (badge) {
    case 'pronta':
      return 'text-positive-surface-foreground';
    case 'aguardando-criacao':
    case 'aguardando-confirmacao':
      return 'text-attention-surface-foreground';
    case 'ignorada':
      return 'text-muted-foreground';
    default:
      return 'text-critical-surface-foreground';
  }
}

export function classeBordaCardRevisao(badge: BadgeRevisaoFicha): string {
  switch (badge) {
    case 'pronta':
      return 'border-positive-surface-foreground/30 bg-positive-surface/20';
    case 'aguardando-criacao':
    case 'aguardando-confirmacao':
      return 'border-attention-surface-foreground/30 bg-attention-surface/20';
    case 'ignorada':
      return 'border-muted bg-muted/20';
    default:
      return 'border-critical-surface-foreground/30 bg-critical-surface/15';
  }
}

export function montarApresentacaoCard(
  card: FichaLoteCard,
  mapeamento: MapeamentoColunas,
  insumosPorId: Map<string, InsumoCompraRef> = new Map(),
): ApresentacaoCardRevisao {
  const bloqueiosEstruturais = card.pendencias.filter(
    (p) => p.tipo === 'campo-obrigatorio' || p.tipo === 'valor-invalido',
  );

  const insumosParaCriar = card.pendencias
    .filter((p): p is Extract<PendenciaFichaLote, { tipo: 'insumo-inexistente' }> =>
      p.tipo === 'insumo-inexistente',
    )
    .map((p) => p.nome);

  const precisaConfirmarProduto = card.pendencias.some((p) => p.tipo === 'produto-semelhante');
  const produtoSemelhante = card.pendencias.find(
    (p): p is Extract<PendenciaFichaLote, { tipo: 'produto-semelhante' }> =>
      p.tipo === 'produto-semelhante',
  );
  const produtoSeraCriado =
    !card.produtoEncontrado &&
    !precisaConfirmarProduto &&
    card.decisaoProdutoAusente !== 'ignorar' &&
    (card.decisaoProdutoAusente === 'criar' || !card.decisaoProdutoAusente);

  const indicesProblematicos = new Set<number>();
  const cartoesPendencia: CartaoPendenciaRevisao[] = [];

  // Unidades inválidas — um cartão por linha afetada
  for (const linha of card.linhas) {
    if (!linhaTemAviso(linha, 'unidade-desconhecida')) continue;
    const undBruta = lerCampoLinha(linha, mapeamento, CAMPOS_FICHA.unidade);
    const chave = undBruta
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
    if (chave && card.decisoesUnidades[chave]) continue;

    const ctx = contextoDaLinha(linha, mapeamento);
    indicesProblematicos.add(linha.indice);
    cartoesPendencia.push({
      id: `und-${card.id}-${linha.indice}-${undBruta}`,
      nivel: 'atencao',
      tipo: 'unidade',
      titulo: ctx.ingrediente,
      resumo: `Unidade "${undBruta || '(vazio)'}" não é válida.`,
      valorEncontrado: undBruta || '(vazio)',
      coluna: 'UNIDADE',
      esperado: 'g, kg, ml, L ou un',
      contexto: ctx,
      unidadeBruta: undBruta,
      indiceLinha: linha.indice,
      nomeInsumo: ctx.ingrediente,
    });
  }

  // Incompatibilidade dimensional (catálogo × uso na ficha)
  for (const pend of card.pendencias) {
    if (pend.tipo !== 'unidade-incompativel') continue;
    const linha =
      pend.numeroLinha != null
        ? card.linhas.find((l) => l.numeroLinhaPlanilha === pend.numeroLinha)
        : card.linhas.find(
            (l) =>
              normalizarTexto(l.registro?.nomeInsumo || l.insumoAusenteNome || '') ===
              normalizarTexto(pend.nomeItem),
          );
    const ctx = linha
      ? contextoDaLinha(linha, mapeamento)
      : {
          ingrediente: pend.nomeItem,
          quantidade: '—',
          unidade: pend.unidadeUso || '—',
          numeroLinha: pend.numeroLinha,
        };
    if (linha) indicesProblematicos.add(linha.indice);
    const ehEmbalagem = linha?.registro?.papelItem === 'embalagem';
    const textos = textosAcaoUnidadeIncompativel({
      nomeItem: pend.nomeItem,
      ehEmbalagem,
    });
    cartoesPendencia.push({
      id: `und-dim-${card.id}-${pend.nomeItem}-${pend.unidadeUso}-${pend.unidadeCatalogo}`,
      nivel: 'atencao',
      tipo: 'unidade-incompativel',
      titulo: pend.nomeItem,
      resumo: textos.resumo,
      explicacao: textos.explicacao,
      impacto: textos.impacto,
      ondeResolver: textos.ondeResolver,
      recomendacaoPosImportacao: textos.recomendacaoPosImportacao,
      valorEncontrado: pend.unidadeUso,
      coluna: 'UNIDADE',
      contexto: ctx,
      unidadeBruta: pend.unidadeUso,
      indiceLinha: linha?.indice,
      nomeInsumo: pend.nomeItem,
    });
  }

  // Quantidade / campos inválidos
  for (const linha of card.linhas) {
    const avisosQtd = linha.avisos.filter(
      (a) =>
        a.codigo === 'valor-invalido' ||
        (a.codigo === 'campo-faltando' && mensagemPareceQuantidade(a.mensagem)),
    );
    if (avisosQtd.length === 0) continue;

    const ctx = contextoDaLinha(linha, mapeamento);
    const qtdBruta = lerCampoLinha(linha, mapeamento, CAMPOS_FICHA.quantidade);
    indicesProblematicos.add(linha.indice);
    cartoesPendencia.push({
      id: `qtd-${card.id}-${linha.indice}`,
      nivel: 'bloqueio',
      tipo: 'quantidade',
      titulo: ctx.ingrediente,
      resumo: qtdBruta
        ? `Quantidade "${qtdBruta}" não pôde ser interpretada.`
        : 'Quantidade vazia ou inválida.',
      valorEncontrado: qtdBruta || '(vazio)',
      coluna: 'QUANTIDADE',
      esperado: 'um número (ex.: 400 ou 0,5)',
      contexto: ctx,
      indiceLinha: linha.indice,
      nomeInsumo: ctx.ingrediente,
    });
  }

  // Outros campos obrigatórios (produto/ingrediente) sem duplicar qtd
  for (const pend of bloqueiosEstruturais) {
    if (pend.tipo === 'valor-invalido') continue;
    if (pend.tipo === 'campo-obrigatorio' && mensagemPareceQuantidade(pend.mensagem)) continue;

    const linha =
      pend.numeroLinha != null
        ? card.linhas.find((l) => l.numeroLinhaPlanilha === pend.numeroLinha)
        : undefined;
    const ctx = linha
      ? contextoDaLinha(linha, mapeamento)
      : {
          ingrediente: '—',
          quantidade: '—',
          unidade: '—',
          numeroLinha: pend.numeroLinha,
        };

    if (linha) indicesProblematicos.add(linha.indice);

    cartoesPendencia.push({
      id: `campo-${card.id}-${pend.mensagem}-${pend.numeroLinha ?? 'x'}`,
      nivel: 'bloqueio',
      tipo: 'campo',
      titulo: ctx.ingrediente !== '—' ? ctx.ingrediente : card.nomeProduto,
      resumo: pend.mensagem,
      valorEncontrado: undefined,
      coluna: mensagemPareceProduto(pend.mensagem)
        ? 'PRODUTO'
        : mensagemPareceIngrediente(pend.mensagem)
          ? 'INGREDIENTE'
          : undefined,
      esperado: 'valor preenchido na planilha',
      contexto: ctx,
      indiceLinha: linha?.indice,
    });
  }

  const qtdReconhecidos = Math.max(
    0,
    card.quantidadeIngredientes - insumosParaCriar.length,
  );

  const ingredientesClassificados = card.linhas
    .filter((l) => !indicesProblematicos.has(l.indice))
    .map((l) => {
      const ctx = contextoDaLinha(l, mapeamento);
      const status = classificarLinhaIngrediente(l, insumosPorId);
      return {
        indice: l.indice,
        nome: ctx.ingrediente,
        quantidade: ctx.quantidade,
        unidade: ctx.unidade,
        status,
      };
    })
    .filter((i) => i.nome && i.nome !== '—');

  const ingredientesOk: IngredienteOkRevisao[] = ingredientesClassificados
    .filter(
      (i): i is IngredienteOkRevisao & { status: 'pronto' | 'identificado-incompleto' } =>
        i.status === 'pronto' || i.status === 'identificado-incompleto',
    )
    .map((i) => ({
      indice: i.indice,
      nome: i.nome,
      quantidade: i.quantidade,
      unidade: i.unidade,
      status: i.status,
    }));

  const qtdProntos = ingredientesOk.filter((i) => i.status === 'pronto').length;
  const qtdIdentificadosIncompletos = ingredientesOk.filter(
    (i) => i.status === 'identificado-incompleto',
  ).length;

  const resumo: ItemSituacaoRevisao[] = [];

  if (card.produtoEncontrado) {
    resumo.push({ nivel: 'ok', texto: 'Produto identificado', natureza: 'info' });
  } else if (precisaConfirmarProduto) {
    resumo.push({
      nivel: 'atencao',
      texto: 'Produto semelhante encontrado',
      natureza: 'pendencia',
    });
  } else if (produtoSeraCriado) {
    resumo.push({ nivel: 'ok', texto: 'Produto será criado', natureza: 'info' });
  }

  const classif = card.classificacaoConfirmada ?? card.classificacaoReceita?.tipo;
  if (classif === 'base-producao') {
    resumo.push({
      nivel: card.classificacaoReceita?.precisaConfirmar && !card.classificacaoConfirmada
        ? 'atencao'
        : 'ok',
      texto: 'Base para Produção',
      natureza:
        card.classificacaoReceita?.precisaConfirmar && !card.classificacaoConfirmada
          ? 'pendencia'
          : 'info',
    });
  } else if (classif === 'produto-final') {
    resumo.push({ nivel: 'ok', texto: 'Produto final', natureza: 'info' });
  }

  const modo =
    card.rendimentoConfirmado != null && card.rendimentoConfirmado > 1
      ? 'lote'
      : card.interpretacao?.modoProducao;
  if (modo === 'lote') {
    const rend =
      card.rendimentoConfirmado ??
      card.interpretacao?.rendimento?.valor;
    resumo.push({
      nivel: 'ok',
      texto:
        rend != null
          ? `Produção em lote · rendimento ${rend}`
          : 'Produção em lote',
      natureza: 'info',
    });
  } else if (modo === 'unitaria') {
    resumo.push({ nivel: 'ok', texto: 'Produção unitária', natureza: 'info' });
  }

  if (card.tempoPreparoConfirmado != null && card.tempoPreparoConfirmado > 0) {
    resumo.push({
      nivel: 'ok',
      texto: `Tempo de preparo: ${card.tempoPreparoConfirmado} min`,
      natureza: 'info',
    });
  }

  if (card.quantidadeEmbalagens > 0) {
    const embalagensComVinculo = card.linhas.filter((l) => {
      if (l.registro?.papelItem !== 'embalagem') return false;
      if (l.decisaoInsumoAusente === 'ignorar') return false;
      const chave = normalizarTexto(l.insumoAusenteNome || l.registro.nomeInsumo || '');
      const dec = chave ? card.decisoesInsumos[chave] : undefined;
      return !!(
        l.insumoSelecionadoId ||
        (dec?.decisao === 'selecionar' && dec.insumoSelecionadoId)
      );
    }).length;
    if (embalagensComVinculo > 0) {
      resumo.push({
        nivel: 'ok',
        texto:
          embalagensComVinculo === 1
            ? '1 embalagem vinculada'
            : `${embalagensComVinculo} embalagens vinculadas`,
        natureza: 'info',
      });
    }
    const pendentesEmb = card.quantidadeEmbalagens - embalagensComVinculo;
    if (pendentesEmb > 0) {
      resumo.push({
        nivel: 'atencao',
        texto:
          pendentesEmb === 1
            ? '1 embalagem ainda sem vínculo'
            : `${pendentesEmb} embalagens ainda sem vínculo`,
        natureza: 'pendencia',
      });
    }
  }

  if (qtdProntos > 0) {
    resumo.push({
      nivel: 'ok',
      texto:
        qtdProntos === 1
          ? '1 ingrediente pronto'
          : `${qtdProntos} ingredientes prontos`,
      natureza: 'info',
    });
  }

  if (qtdIdentificadosIncompletos > 0) {
    const incompletos = ingredientesOk.filter((i) => i.status === 'identificado-incompleto');
    const nomes = incompletos.map((i) => i.nome).filter(Boolean);
    const amostra = nomes.slice(0, 3).join(', ');
    const resto = nomes.length > 3 ? ` e mais ${nomes.length - 3}` : '';
    resumo.push({
      nivel: 'atencao',
      texto:
        qtdIdentificadosIncompletos === 1
          ? `1 item precisa de dados de compra${amostra ? ` (${amostra})` : ''}`
          : `${qtdIdentificadosIncompletos} itens precisam de dados de compra${amostra ? `: ${amostra}${resto}` : ''}`,
      natureza: 'pendencia',
    });
  }

  if (insumosParaCriar.length > 0) {
    resumo.push({
      nivel: 'atencao',
      texto:
        insumosParaCriar.length === 1
          ? '1 ingrediente não encontrado — informe dados de compra ou vincule'
          : `${insumosParaCriar.length} ingredientes não encontrados — informe dados de compra ou vincule`,
      natureza: 'pendencia',
    });
  }

  const nUndIncompativel = cartoesPendencia.filter((c) => c.tipo === 'unidade-incompativel').length;
  const nUnd = cartoesPendencia.filter((c) => c.tipo === 'unidade').length;
  const nQtd = cartoesPendencia.filter((c) => c.tipo === 'quantidade').length;
  if (nUndIncompativel > 0) {
    resumo.push({
      nivel: 'atencao',
      texto:
        nUndIncompativel === 1
          ? 'Verificar unidade utilizada'
          : `${nUndIncompativel} itens: verificar unidade utilizada`,
      natureza: 'pendencia',
    });
  }
  if (nUnd > 0) {
    resumo.push({
      nivel: 'atencao',
      texto:
        nUnd === 1
          ? '1 unidade ainda não definida'
          : `${nUnd} unidades ainda não definidas`,
      natureza: 'pendencia',
    });
  }
  if (nQtd > 0) {
    resumo.push({
      nivel: 'bloqueio',
      texto: nQtd === 1 ? '1 quantidade inválida' : `${nQtd} quantidades inválidas`,
      natureza: 'pendencia',
    });
  }

  // Deduplica por texto
  const vistosTexto = new Set<string>();
  const resumoUnico = resumo.filter((item) => {
    if (vistosTexto.has(item.texto)) return false;
    vistosTexto.add(item.texto);
    return true;
  });

  const resumoPendencias = resumoUnico.filter((i) => i.natureza === 'pendencia');
  const resumoRecomendacoes = resumoUnico.filter((i) => i.natureza === 'recomendacao');

  let badge: BadgeRevisaoFicha;
  const temAcaoObrigatoria =
    resumoPendencias.length > 0 ||
    cartoesPendencia.length > 0 ||
    qtdIdentificadosIncompletos > 0;

  if (card.status === 'ignorada' || card.decisaoProdutoAusente === 'ignorar') {
    badge = 'ignorada';
  } else if (
    !temAcaoObrigatoria &&
    (fichaLoteEstaPronta(card) || card.status === 'pronta')
  ) {
    // Verde / "Pronta" SOMENTE sem nenhuma ação obrigatória visível
    badge = 'pronta';
  } else if (nUnd > 0) {
    badge = 'unidade-invalida';
  } else if (nQtd > 0) {
    badge = 'quantidade-invalida';
  } else if (
    bloqueiosEstruturais.some(
      (p) => p.tipo === 'campo-obrigatorio' && mensagemPareceProduto(p.mensagem),
    )
  ) {
    badge = 'produto-nao-identificado';
  } else if (
    bloqueiosEstruturais.some(
      (p) => p.tipo === 'campo-obrigatorio' && mensagemPareceIngrediente(p.mensagem),
    )
  ) {
    badge = 'ingrediente-nao-identificado';
  } else if (bloqueiosEstruturais.length > 0) {
    badge = 'campo-faltando';
  } else if (precisaConfirmarProduto) {
    badge = 'aguardando-confirmacao';
  } else if (
    card.linhas.some(linhaFichaAguardandoCriacao) ||
    produtoSeraCriado ||
    insumosParaCriar.length > 0
  ) {
    badge = 'aguardando-criacao';
  } else if (temAcaoObrigatoria) {
    badge = 'aguardando-confirmacao';
  } else {
    badge = 'aguardando-confirmacao';
  }

  const nAcoes = resumoPendencias.length;
  return {
    badge,
    rotuloBadge: rotuloBadgeComAcoes(badge, nAcoes),
    resumo: resumoUnico,
    resumoPendencias,
    resumoRecomendacoes,
    cartoesPendencia,
    ingredientesOk,
    qtdProntos,
    qtdIdentificadosIncompletos,
    qtdReconhecidos,
    precisaConfirmarProduto,
    produtoSemelhanteNome: produtoSemelhante?.semelhanteNome,
    produtoSeraCriado,
    insumosParaCriar,
  };
}
