/**
 * Cria a Sessão de Importação a partir do resumo pós-lote.
 * Extrai referências (IDs) para revalidação posterior nos módulos.
 */

import type { ItemResumoPosImportacao } from '@/lib/importacao/assistente/montarResumoAssistentePosImportacao';
import { compraInsumoEstaCompleta } from '@/lib/importacao/insumos/regraQuantidadeFichaVsCompra';
import type { FichaLoteCard } from '@/lib/importacao/lote/tiposLote';
import type { ResumoFichasLote } from '@/lib/importacao/lote/tiposLote';
import { normalizarTexto } from '@/lib/importacao/texto';
import type {
  ConsultaPendenciaSessao,
  MarcoSessaoImportacao,
  ModuloOrigemSessaoImportacao,
  PendenciaSessaoImportacao,
  SessaoImportacao,
} from '@/lib/importacao/sessao/tiposSessaoImportacao';

export type InsumoRefSessao = {
  id: string;
  nome: string;
  custo_embalagem: number;
  quantidade_embalagem: number;
};

export type ProdutoRefSessao = {
  id: string;
  nome: string;
  tipo: string;
  categoria?: string | null;
};

function rotaPorCta(
  ctaAcao: ItemResumoPosImportacao['ctaAcao'],
): PendenciaSessaoImportacao['ctaRota'] {
  if (ctaAcao === 'revisar-ingredientes' || ctaAcao === 'resolver-compra') {
    return '/ingredientes';
  }
  if (
    ctaAcao === 'abrir-ficha' ||
    ctaAcao === 'revisar-fichas' ||
    ctaAcao === 'definir-tempo'
  ) {
    return '/fichas-tecnicas';
  }
  return '/importacao';
}

function moduloPorCta(
  ctaAcao: ItemResumoPosImportacao['ctaAcao'],
  id: string,
): ModuloOrigemSessaoImportacao {
  if (ctaAcao === 'revisar-ingredientes' || ctaAcao === 'resolver-compra') {
    return 'ingredientes';
  }
  if (id.includes('embalagem')) return 'embalagens';
  if (id.includes('categoria') || id.includes('classificacao')) return 'produtos';
  return 'fichas';
}

function consultaPorItem(item: ItemResumoPosImportacao): ConsultaPendenciaSessao {
  if (item.id === 'compra-incompleta' || item.id === 'insumo-inexistente') {
    return 'insumo-compra-incompleta';
  }
  if (item.id.startsWith('unidade-incompativel:')) return 'ficha-revisar-unidade';
  if (item.id === 'rendimento-ausente' || item.id === 'rendimento-ambiguo') {
    return 'ficha-sem-rendimento';
  }
  if (item.id === 'embalagem-sem-vinculo') return 'ficha-sem-embalagem';
  return 'snapshot-entidades';
}

function idsProdutosDosCards(cards: FichaLoteCard[], produtos: ProdutoRefSessao[]): string[] {
  const porNome = new Map(produtos.map((p) => [normalizarTexto(p.nome), p.id]));
  const ids = new Set<string>();
  for (const card of cards) {
    if (card.status === 'ignorada') continue;
    const id =
      card.produtoSelecionadoId ||
      card.produtoIdExistente ||
      porNome.get(normalizarTexto(card.nomeProduto));
    if (id) ids.add(id);
  }
  return [...ids];
}

function coletarInsumosIncompletos(
  cards: FichaLoteCard[],
  insumos: InsumoRefSessao[],
): string[] {
  const porId = new Map(insumos.map((i) => [i.id, i]));
  const ids = new Set<string>();
  for (const card of cards) {
    if (card.status === 'ignorada') continue;
    for (const linha of card.linhas) {
      const id = linha.insumoSelecionadoId;
      if (!id) continue;
      const cad = porId.get(id);
      if (!cad || !compraInsumoEstaCompleta(cad)) ids.add(id);
    }
  }
  // Fallback: todos incompletos do catálogo tocados por nome
  if (ids.size === 0) {
    for (const i of insumos) {
      if (!compraInsumoEstaCompleta(i)) ids.add(i.id);
    }
  }
  return [...ids];
}

function coletarProdutosComPendenciaTipo(
  cards: FichaLoteCard[],
  produtos: ProdutoRefSessao[],
  tipoPendencia: string,
): string[] {
  const porNome = new Map(produtos.map((p) => [normalizarTexto(p.nome), p.id]));
  const ids = new Set<string>();
  for (const card of cards) {
    if (card.status === 'ignorada') continue;
    const tem = card.pendencias.some((p) => p.tipo === tipoPendencia);
    if (!tem) continue;
    const id =
      card.produtoSelecionadoId ||
      card.produtoIdExistente ||
      porNome.get(normalizarTexto(card.nomeProduto));
    if (id) ids.add(id);
  }
  return [...ids];
}

function coletarProdutosSemCategoria(
  produtosImportadosIds: string[],
  produtos: ProdutoRefSessao[],
): string[] {
  return produtos
    .filter(
      (p) =>
        produtosImportadosIds.includes(p.id) &&
        (p.tipo === 'unitario' || p.tipo === 'receita') &&
        (p.categoria == null || p.categoria === undefined),
    )
    .map((p) => p.id);
}

function entidadeIdsParaItem(
  item: ItemResumoPosImportacao,
  ctx: {
    cards: FichaLoteCard[];
    produtos: ProdutoRefSessao[];
    insumos: InsumoRefSessao[];
    produtosImportadosIds: string[];
  },
): string[] {
  const consulta = consultaPorItem(item);
  if (consulta === 'insumo-compra-incompleta') {
    return coletarInsumosIncompletos(ctx.cards, ctx.insumos);
  }
  if (consulta === 'ficha-sem-rendimento') {
    return coletarProdutosComPendenciaTipo(ctx.cards, ctx.produtos, 'rendimento-ausente');
  }
  if (consulta === 'ficha-revisar-unidade') {
    if (item.nomeProduto) {
      const p = ctx.produtos.find(
        (x) => normalizarTexto(x.nome) === normalizarTexto(item.nomeProduto!),
      );
      return p ? [p.id] : ctx.produtosImportadosIds;
    }
    return coletarProdutosComPendenciaTipo(ctx.cards, ctx.produtos, 'unidade-incompativel');
  }
  if (consulta === 'ficha-sem-embalagem') {
    return ctx.produtosImportadosIds;
  }
  return ctx.produtosImportadosIds;
}

function montarMarcos(resumoLote: ResumoFichasLote, classificacaoPendente: boolean): MarcoSessaoImportacao[] {
  const marcos: MarcoSessaoImportacao[] = [];
  if ((resumoLote.ingredientesCriados ?? 0) + (resumoLote.ingredientesReutilizados ?? 0) > 0) {
    marcos.push({
      id: 'ingredientes-importados',
      rotulo: 'Ingredientes importados',
      concluido: true,
      modulo: 'ingredientes',
    });
  }
  // Embalagens: se houve fichas importadas, consideramos o marco de vínculo tratado na revisão
  if ((resumoLote.fichasImportadas ?? 0) > 0) {
    marcos.push({
      id: 'embalagens-importadas',
      rotulo: 'Embalagens importadas',
      concluido: true,
      modulo: 'embalagens',
    });
  }
  if ((resumoLote.produtosCriados ?? 0) > 0 || (resumoLote.fichasImportadas ?? 0) > 0) {
    marcos.push({
      id: 'produtos-importados',
      rotulo: 'Produtos importados',
      concluido: true,
      modulo: 'produtos',
    });
  }
  marcos.push({
    id: 'classificacao-inteligente',
    rotulo: 'Classificação Inteligente concluída',
    concluido: !classificacaoPendente,
    modulo: 'classificacao',
  });
  return marcos;
}

export function criarSessaoImportacao(input: {
  tenantId: string;
  pendenciasResumo: ItemResumoPosImportacao[];
  cards: FichaLoteCard[];
  produtos: ProdutoRefSessao[];
  insumos: InsumoRefSessao[];
  resumoLote: ResumoFichasLote;
  classificacaoPendente: boolean;
}): SessaoImportacao {
  const produtosImportadosIds = idsProdutosDosCards(input.cards, input.produtos);
  const ctx = {
    cards: input.cards,
    produtos: input.produtos,
    insumos: input.insumos,
    produtosImportadosIds,
  };

  const pendencias: PendenciaSessaoImportacao[] = input.pendenciasResumo
    .map((item) => {
      const consulta = consultaPorItem(item);
      return {
        id: item.id,
        modulo: moduloPorCta(item.ctaAcao, item.id),
        titulo: item.texto,
        justificativa: item.justificativa,
        ctaRotulo: item.ctaRotulo,
        ctaRota: rotaPorCta(item.ctaAcao),
        consulta,
        entidadeIds: entidadeIdsParaItem(item, ctx),
        nomeProduto: item.nomeProduto,
      } satisfies PendenciaSessaoImportacao;
    })
    .filter((p) => p.consulta !== 'snapshot-entidades');

  // Produtos sem categoria (módulo Produtos) — se houver no escopo importado
  const semCategoria = coletarProdutosSemCategoria(produtosImportadosIds, input.produtos);
  if (semCategoria.length > 0 && !pendencias.some((p) => p.id === 'produtos-sem-categoria')) {
    pendencias.push({
      id: 'produtos-sem-categoria',
      modulo: 'produtos',
      titulo:
        semCategoria.length === 1
          ? '1 produto sem categoria'
          : `${semCategoria.length} produtos sem categoria`,
      justificativa: 'Categorias ajudam a organizar o catálogo e os relatórios.',
      ctaRotulo: 'Organizar categorias',
      ctaRota: '/produtos',
      consulta: 'produto-sem-categoria',
      entidadeIds: semCategoria,
    });
  }

  if (input.classificacaoPendente) {
    pendencias.push({
      id: 'classificacao-inteligente',
      modulo: 'classificacao',
      titulo: 'Classificação Inteligente aguardando confirmação',
      justificativa:
        'Revise as sugestões do Assistente antes de concluir a organização dos produtos.',
      ctaRotulo: 'Revisar classificação',
      ctaRota: '/importacao',
      consulta: 'classificacao-inteligente',
      entidadeIds: [],
    });
  }

  return {
    id: `sessao-${Date.now()}`,
    tenantId: input.tenantId,
    criadaEm: new Date().toISOString(),
    status: 'ativa',
    totalPendenciasInicial: pendencias.length,
    pendencias,
    marcos: montarMarcos(input.resumoLote, input.classificacaoPendente),
    produtosImportadosIds,
    classificacaoConfirmada: !input.classificacaoPendente,
  };
}
