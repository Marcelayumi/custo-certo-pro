import { getApiErrorMessage } from '@/lib/api/apiError';
import type { FuncoesPersistenciaFicha } from '@/lib/importacao/executarImportacaoFichas';
import {
  aplicarAcaoLoteFichas,
  recalcularStatusFicha,
  type AcaoLoteFichas,
  type InsumoRefLote,
} from '@/lib/importacao/lote/fichasLote';
import type { FichaLoteCard } from '@/lib/importacao/lote/tiposLote';
import { payloadProdutoImportacaoFicha } from '@/lib/importacao/payloadProdutoFicha';
import { rendimentoEfetivoParaCard } from '@/lib/importacao/lote/interpretarEstruturaReceita';
import { normalizarTexto } from '@/lib/importacao/texto';
import type { MapeamentoColunas } from '@/lib/importacao/tiposImportacao';

export type ResumoAcaoLoteFichas = {
  produtosCriados: number;
  insumosCriados: number;
  insumosReutilizados: number;
  erros: Array<{ nome: string; mensagem: string }>;
};

function nomesInsumosAusentes(card: FichaLoteCard): string[] {
  const vistos = new Set<string>();
  const nomes: string[] = [];
  for (const linha of card.linhas) {
    if (!linha.insumoAusenteNome) continue;
    if (linha.registro?.papelItem === 'preparo') continue;
    const chave = normalizarTexto(linha.insumoAusenteNome);
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    nomes.push(linha.insumoAusenteNome);
  }
  return nomes;
}

/**
 * Confirma ação em lote COM persistência.
 *
 * Produtos inexistentes podem ser criados em lote com segurança.
 * Ingredientes novos NÃO são criados automaticamente: a quantidade da receita
 * nunca vira quantidade de embalagem. Só vinculamos existentes / semelhantes.
 * Cadastro novo ocorre no modal com dados de compra.
 */
export async function executarAcaoLoteFichas(input: {
  cards: FichaLoteCard[];
  acao: AcaoLoteFichas;
  mapeamento: MapeamentoColunas;
  insumosExistentes?: InsumoRefLote[];
  persistencia: FuncoesPersistenciaFicha;
  onProgresso?: (atual: number, total: number, rotulo: string) => void;
}): Promise<{ cards: FichaLoteCard[]; resumo: ResumoAcaoLoteFichas }> {
  const erros: ResumoAcaoLoteFichas['erros'] = [];
  let produtosCriados = 0;
  let insumosCriados = 0;
  let insumosReutilizados = 0;

  const comDecisoes = aplicarAcaoLoteFichas(
    input.cards,
    input.acao,
    input.mapeamento,
    input.insumosExistentes ?? [],
  );

  if (input.acao.tipo === 'ignorar-todos-insumos-ausentes') {
    return {
      cards: comDecisoes,
      resumo: { produtosCriados: 0, insumosCriados: 0, insumosReutilizados: 0, erros },
    };
  }

  const criarProdutos =
    input.acao.tipo === 'criar-todos-produtos' || input.acao.tipo === 'resolver-iguais-criar';
  const vincularInsumos =
    input.acao.tipo === 'criar-todos-insumos' || input.acao.tipo === 'resolver-iguais-criar';

  const produtosLocal = new Map<string, string>();
  const insumosLocal = new Map<string, string>();

  if (criarProdutos) {
    const nomesPendentes = new Map<string, FichaLoteCard>();
    for (const card of comDecisoes) {
      if (card.status === 'erro' || card.status === 'ignorada') continue;
      if (card.produtoEncontrado) continue;
      if (card.decisaoProdutoAusente !== 'criar') continue;
      const chave = normalizarTexto(card.nomeProduto);
      if (!nomesPendentes.has(chave)) nomesPendentes.set(chave, card);
    }

    let i = 0;
    const total = Math.max(nomesPendentes.size, 1);
    for (const [chave, card] of nomesPendentes) {
      const nome = card.nomeProduto;
      i += 1;
      input.onProgresso?.(i, total, `Produto: ${nome}`);
      try {
        const existente = input.persistencia.resolverProdutoId?.(chave);
        if (existente) {
          produtosLocal.set(chave, existente);
          continue;
        }
        const rend = card.interpretacao
          ? rendimentoEfetivoParaCard(card.interpretacao, card.rendimentoConfirmado)
          : { valor: card.rendimentoConfirmado ?? null };
        const tipoBase =
          (card.classificacaoConfirmada ?? card.classificacaoReceita?.tipo) ===
          'base-producao'
            ? ('preparo' as const)
            : undefined;
        const criado = await input.persistencia.criarProduto(
          payloadProdutoImportacaoFicha(nome, {
            rendimento: rend.valor,
            tempo_producao: card.tempoPreparoConfirmado,
            tipo: tipoBase,
          }),
        );
        produtosLocal.set(chave, criado.id);
        produtosCriados += 1;
      } catch (err) {
        erros.push({ nome, mensagem: getApiErrorMessage(err) });
      }
    }
  }

  // Só vincula existentes / decisões "selecionar" — nunca cria com dados da ficha.
  if (vincularInsumos) {
    const pendentes = new Map<string, { nome: string; selecionarId?: string }>();

    for (const card of comDecisoes) {
      if (card.status === 'erro' || card.status === 'ignorada') continue;
      for (const nome of nomesInsumosAusentes(card)) {
        const chave = normalizarTexto(nome);
        if (pendentes.has(chave)) continue;
        const dec = card.decisoesInsumos[chave];
        if (dec?.decisao === 'ignorar') continue;
        if (dec?.decisao === 'selecionar' && dec.insumoSelecionadoId) {
          pendentes.set(chave, { nome, selecionarId: dec.insumoSelecionadoId });
          continue;
        }
        // Match por nome no catálogo (sem criar)
        pendentes.set(chave, { nome });
      }
    }

    let i = 0;
    const total = Math.max(pendentes.size, 1);
    for (const [chave, item] of pendentes) {
      i += 1;
      input.onProgresso?.(i, total, `Ingrediente: ${item.nome}`);
      try {
        if (item.selecionarId) {
          insumosLocal.set(chave, item.selecionarId);
          insumosReutilizados += 1;
          continue;
        }
        const existente = input.persistencia.resolverInsumoId?.(chave);
        if (existente) {
          insumosLocal.set(chave, existente);
          insumosReutilizados += 1;
        }
        // Sem match: permanece pendente para cadastro via modal (sem criarInsumo).
      } catch (err) {
        erros.push({ nome: item.nome, mensagem: getApiErrorMessage(err) });
      }
    }
  }

  const resultado = comDecisoes.map((card) => {
    if (card.status === 'erro' || card.status === 'ignorada') return card;

    let next: FichaLoteCard = {
      ...card,
      linhas: card.linhas.map((l) => ({ ...l })),
      decisoesInsumos: { ...card.decisoesInsumos },
    };

    const chaveProduto = normalizarTexto(card.nomeProduto);
    const produtoId =
      produtosLocal.get(chaveProduto) ??
      (card.produtoEncontrado
        ? (card.produtoIdExistente ?? card.produtoSelecionadoId)
        : undefined) ??
      input.persistencia.resolverProdutoId?.(chaveProduto);

    if (criarProdutos && produtoId) {
      next = {
        ...next,
        produtoEncontrado: true,
        produtoIdExistente: produtoId,
        produtoSelecionadoId: produtoId,
        produtoSemelhante: undefined,
        decisaoProdutoAusente: 'selecionar',
        linhas: next.linhas.map((l) => ({
          ...l,
          produtoAusenteNome: undefined,
          decisaoProdutoAusente: undefined,
          duplicadoIdExistente: produtoId,
          avisos: l.avisos.filter((a) => a.codigo !== 'produto-nao-encontrado'),
        })),
      };
    }

    if (vincularInsumos) {
      const decisoesInsumos = { ...next.decisoesInsumos };
      next = {
        ...next,
        linhas: next.linhas.map((l) => {
          if (!l.insumoAusenteNome) return l;
          const chave = normalizarTexto(l.insumoAusenteNome);
          const dec = decisoesInsumos[chave];
          if (dec?.decisao === 'ignorar') {
            return { ...l, decisaoInsumoAusente: 'ignorar' };
          }
          const insumoId =
            insumosLocal.get(chave) ??
            dec?.insumoSelecionadoId ??
            input.persistencia.resolverInsumoId?.(chave);
          if (!insumoId) return l;
          decisoesInsumos[chave] = {
            decisao: 'selecionar',
            insumoSelecionadoId: insumoId,
          };
          return {
            ...l,
            insumoAusenteNome: undefined,
            decisaoInsumoAusente: undefined,
            insumoSelecionadoId: insumoId,
            avisos: l.avisos.filter((a) => a.codigo !== 'insumo-nao-encontrado'),
          };
        }),
        decisoesInsumos,
      };
    }

    next = {
      ...next,
      linhas: next.linhas.map((l) => {
        if (l.decisaoInsumoAusente === 'ignorar') return l;
        if (l.produtoAusenteNome || l.insumoAusenteNome) return l;
        if (!l.registro || l.registro.quantidade <= 0) return l;
        const estruturais = l.avisos.filter(
          (a) =>
            a.codigo === 'campo-faltando' ||
            a.codigo === 'valor-invalido' ||
            a.codigo === 'unidade-desconhecida',
        );
        if (estruturais.length > 0) return { ...l, avisos: estruturais };
        return { ...l, status: 'ok' as const, avisos: [] };
      }),
    };

    return recalcularStatusFicha(next, input.mapeamento, input.insumosExistentes ?? []);
  });

  return {
    cards: resultado,
    resumo: { produtosCriados, insumosCriados, insumosReutilizados, erros },
  };
}
