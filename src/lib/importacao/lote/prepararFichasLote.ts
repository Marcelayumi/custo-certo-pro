import { getApiErrorMessage } from '@/lib/api/apiError';
import type { FuncoesPersistenciaFicha } from '@/lib/importacao/executarImportacaoFichas';
import {
  aplicarDecisoesNasLinhas,
  recalcularStatusFicha,
} from '@/lib/importacao/lote/fichasLote';
import type { FichaLoteCard } from '@/lib/importacao/lote/tiposLote';
import { prepararImportacaoFichas } from '@/lib/importacao/prepararImportacaoFichas';
import type { MapeamentoColunas } from '@/lib/importacao/tiposImportacao';
import { linhaFichaPodePreparar } from '@/lib/importacao/validarFichas';
import { normalizarTexto } from '@/lib/importacao/texto';

export type ResumoPreparacaoFichasLote = {
  produtosCriados: number;
  insumosCriados: number;
  fichasPreparadas: number;
  erros: Array<{ nome: string; mensagem: string }>;
};

/**
 * Cria produtos/insumos das decisões do lote e atualiza os cards
 * para ficarem prontos para a importação definitiva das fichas.
 */
export async function prepararImportacaoFichasLote(input: {
  cards: FichaLoteCard[];
  mapeamento: MapeamentoColunas;
  persistencia: FuncoesPersistenciaFicha;
  onProgresso?: (atual: number, total: number, nomeFicha: string) => void;
}): Promise<{ cards: FichaLoteCard[]; resumo: ResumoPreparacaoFichasLote }> {
  const erros: ResumoPreparacaoFichasLote['erros'] = [];
  let produtosCriados = 0;
  let insumosCriados = 0;
  let fichasPreparadas = 0;

  const candidatas = input.cards.filter((c) => {
    if (c.status === 'erro' || c.status === 'ignorada') return false;
    const linhas = aplicarDecisoesNasLinhas(c, input.mapeamento);
    return linhas.some(linhaFichaPodePreparar);
  });

  const total = Math.max(candidatas.length, 1);
  let atual = 0;
  const resultado: FichaLoteCard[] = [];

  // Maps compartilhados entre fichas (mesmo produto/insumo em várias fichas)
  const produtosLocal = new Map<string, string>();
  const insumosLocal = new Map<string, string>();

  const persistencia: FuncoesPersistenciaFicha = {
    ...input.persistencia,
    criarProduto: async (payload) => {
      const criado = await input.persistencia.criarProduto(payload);
      produtosLocal.set(normalizarTexto(criado.nome), criado.id);
      return criado;
    },
    criarInsumo: async (payload) => {
      const criado = await input.persistencia.criarInsumo(payload);
      insumosLocal.set(normalizarTexto(criado.nome), criado.id);
      return criado;
    },
    resolverProdutoId: (nomeNorm) =>
      produtosLocal.get(nomeNorm) ?? input.persistencia.resolverProdutoId?.(nomeNorm),
    resolverInsumoId: (nomeNorm) =>
      insumosLocal.get(nomeNorm) ?? input.persistencia.resolverInsumoId?.(nomeNorm),
  };

  for (const card of input.cards) {
    if (card.status === 'erro' || card.status === 'ignorada') {
      resultado.push(card);
      continue;
    }

    const linhasComDecisao = aplicarDecisoesNasLinhas(card, input.mapeamento);
    if (!linhasComDecisao.some(linhaFichaPodePreparar)) {
      resultado.push(card);
      continue;
    }

    atual += 1;
    input.onProgresso?.(atual, total, card.nomeProduto);

    try {
      const { linhas: linhasPrep, resumo } = await prepararImportacaoFichas({
        linhas: linhasComDecisao,
        persistencia,
      });
      produtosCriados += resumo.produtosCriados;
      insumosCriados += resumo.insumosCriados;
      for (const e of resumo.erros) {
        erros.push({ nome: e.nome, mensagem: e.mensagem });
      }

      const produtoId =
        linhasPrep.find((l) => l.duplicadoIdExistente)?.duplicadoIdExistente ??
        card.produtoSelecionadoId ??
        card.produtoSemelhante?.id;

      const decisoesInsumos = { ...card.decisoesInsumos };
      for (const linha of linhasPrep) {
        if (!linha.registro || !linha.insumoSelecionadoId) continue;
        const chave = normalizarTexto(linha.registro.nomeInsumo);
        decisoesInsumos[chave] = {
          decisao: 'selecionar',
          insumoSelecionadoId: linha.insumoSelecionadoId,
        };
      }

      const atualizado = recalcularStatusFicha(
        {
          ...card,
          linhas: linhasPrep.map((l, i) => ({
            ...linhasComDecisao[i],
            ...l,
            numeroLinhaPlanilha: linhasComDecisao[i]?.numeroLinhaPlanilha ?? l.indice + 2,
            nomeAbaOrigem: linhasComDecisao[i]?.nomeAbaOrigem,
          })),
          produtoEncontrado: true,
          produtoSelecionadoId: produtoId,
          produtoSemelhante: undefined,
          decisaoProdutoAusente: produtoId ? 'selecionar' : card.decisaoProdutoAusente,
          decisoesInsumos,
        },
        input.mapeamento,
      );

      if (atualizado.status === 'pronta') fichasPreparadas += 1;
      resultado.push(atualizado);
    } catch (err) {
      erros.push({ nome: card.nomeProduto, mensagem: getApiErrorMessage(err) });
      resultado.push(card);
    }
  }

  return {
    cards: resultado,
    resumo: {
      produtosCriados,
      insumosCriados,
      fichasPreparadas,
      erros,
    },
  };
}
