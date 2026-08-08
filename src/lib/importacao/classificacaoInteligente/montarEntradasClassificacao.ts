/**
 * Monta entradas do motor a partir dos cards do lote + catálogo de produtos.
 * Sem regras financeiras — só estrutura e metadados.
 */

import { montarUsoEntreProdutosDoLote } from '@/lib/importacao/classificacaoInteligente/analisarClassificacaoProdutos';
import type { ProdutoEntradaClassificacaoInteligente } from '@/lib/importacao/classificacaoInteligente/tipos';
import type { FichaLoteCard } from '@/lib/importacao/lote/tiposLote';
import { normalizarTexto } from '@/lib/importacao/texto';

function nomesComponentesDoCard(card: FichaLoteCard): string[] {
  const nomes: string[] = [];
  for (const linha of card.linhas) {
    if (linha.registro?.papelItem === 'embalagem') continue;
    const nome =
      linha.registro?.nomeInsumo ||
      linha.insumoAusenteNome ||
      '';
    const t = nome.trim();
    if (t) nomes.push(t);
  }
  return nomes;
}

function cardPossuiEmbalagem(card: FichaLoteCard): boolean {
  return (
    card.quantidadeEmbalagens > 0 ||
    card.linhas.some((l) => l.registro?.papelItem === 'embalagem')
  );
}

export type ProdutoCatalogoParaClassificacao = {
  id: string;
  nome: string;
  tipo?: string;
  categoria?: string | null;
};

/**
 * Produtos importados no lote (cards) cruzados com o catálogo.
 * Inclui produtos do catálogo cujo nome bate com um card importado.
 */
export function montarEntradasClassificacaoInteligente(params: {
  cards: FichaLoteCard[];
  produtos: ProdutoCatalogoParaClassificacao[];
  /** Incluir só cards com status importada (padrão). */
  apenasImportadas?: boolean;
}): ProdutoEntradaClassificacaoInteligente[] {
  const apenasImportadas = params.apenasImportadas !== false;
  const cards = params.cards.filter((c) =>
    apenasImportadas ? c.status === 'importada' : true,
  );

  const usoPorChave = montarUsoEntreProdutosDoLote(
    cards.map((c) => ({
      nomeProduto: c.nomeProduto,
      nomesComponentes: nomesComponentesDoCard(c),
    })),
  );

  const cardsPorNome = new Map(
    cards.map((c) => [normalizarTexto(c.nomeProduto), c] as const),
  );

  const entradas: ProdutoEntradaClassificacaoInteligente[] = [];
  const idsVistos = new Set<string>();

  for (const produto of params.produtos) {
    const chave = normalizarTexto(produto.nome);
    const card = cardsPorNome.get(chave);
    if (!card) continue;
    if (idsVistos.has(produto.id)) continue;
    idsVistos.add(produto.id);

    entradas.push({
      id: produto.id,
      nome: produto.nome,
      temFicha: true,
      possuiEmbalagem: cardPossuiEmbalagem(card),
      usadoEmFichas: usoPorChave.get(chave) ?? [],
      tipoAtual: produto.tipo,
      categoriaAtual: produto.categoria ?? null,
    });
  }

  // Cards importados ainda sem match de id no catálogo (nome-only) — usa id do card
  for (const card of cards) {
    const chave = normalizarTexto(card.nomeProduto);
    const jaTem = entradas.some((e) => normalizarTexto(e.nome) === chave);
    if (jaTem) continue;
    const id =
      card.produtoSelecionadoId ||
      card.produtoIdExistente ||
      card.id;
    if (idsVistos.has(id)) continue;
    idsVistos.add(id);
    entradas.push({
      id,
      nome: card.nomeProduto,
      temFicha: true,
      possuiEmbalagem: cardPossuiEmbalagem(card),
      usadoEmFichas: usoPorChave.get(chave) ?? [],
    });
  }

  return entradas;
}
