import { getApiErrorMessage } from '@/lib/api/apiError';
import type { FuncoesPersistenciaFicha } from '@/lib/importacao/executarImportacaoFichas';
import {
  aplicarDecisoesNasLinhas,
  fichaLoteEstaPronta,
} from '@/lib/importacao/lote/fichasLote';
import { fichaProntaParaPrecificar } from '@/lib/importacao/lote/prontidaoFichaImportada';
import type { FichaLoteCard, LinhaFichaLote, ResumoFichasLote } from '@/lib/importacao/lote/tiposLote';
import { payloadProdutoImportacaoFicha } from '@/lib/importacao/payloadProdutoFicha';
import { rendimentoEfetivoParaCard } from '@/lib/importacao/lote/interpretarEstruturaReceita';
import type { MapeamentoColunas } from '@/lib/importacao/tiposImportacao';
import { quantidadeFichaEmUnidadeBase } from '@/lib/importacao/validarFichas';
import { normalizarTexto } from '@/lib/importacao/texto';
import type { FichaTecnicaUpsertApi } from '@/types/fichaTecnica';

function ehBaseProducao(card: FichaLoteCard): boolean {
  const tipo =
    card.classificacaoConfirmada ?? card.classificacaoReceita?.tipo ?? 'produto-final';
  return tipo === 'base-producao';
}

/** Bases primeiro, depois produtos que as utilizam. */
function ordenarPorDependencia(cards: FichaLoteCard[]): FichaLoteCard[] {
  return [...cards].sort((a, b) => {
    const aBase = ehBaseProducao(a) ? 0 : 1;
    const bBase = ehBaseProducao(b) ? 0 : 1;
    if (aBase !== bBase) return aBase - bBase;
    return a.nomeProduto.localeCompare(b.nomeProduto, 'pt-BR');
  });
}

/** Itens estruturais esperados na ficha (não ignorados). */
export function contarItensEstruturaisEsperados(linhas: LinhaFichaLote[]): {
  ingredientes: number;
  embalagens: number;
  preparos: number;
} {
  let ingredientes = 0;
  let embalagens = 0;
  let preparos = 0;
  for (const l of linhas) {
    if (!l.registro) continue;
    if (l.decisaoInsumoAusente === 'ignorar') continue;
    if (l.registro.papelItem === 'embalagem') embalagens += 1;
    else if (l.registro.papelItem === 'preparo') preparos += 1;
    else ingredientes += 1;
  }
  return { ingredientes, embalagens, preparos };
}

/**
 * Garante que o payload não “perdeu” embalagens/itens confirmados na revisão.
 * Falha explícita — nunca gravar ficha parcial silenciosa.
 */
export function validarPayloadContraRevisao(
  linhas: LinhaFichaLote[],
  itens: FichaTecnicaUpsertApi['itens'],
): string | null {
  const esperado = contarItensEstruturaisEsperados(linhas);
  const enviados = {
    ingredientes: itens.filter((i) => i.tipoItem === 'INSUMO').length,
    embalagens: itens.filter((i) => i.tipoItem === 'EMBALAGEM').length,
    preparos: itens.filter((i) => i.tipoItem === 'PREPARO').length,
  };
  if (enviados.embalagens < esperado.embalagens) {
    return `A revisão tinha ${esperado.embalagens} embalagem(ns), mas o payload só levou ${enviados.embalagens}. A ficha não foi gravada.`;
  }
  if (enviados.ingredientes + enviados.preparos < esperado.ingredientes + esperado.preparos) {
    return `Itens da revisão foram perdidos no payload (${enviados.ingredientes + enviados.preparos} de ${esperado.ingredientes + esperado.preparos}). A ficha não foi gravada.`;
  }
  return null;
}

/**
 * Importa fichas em lote.
 * Ordem global: Bases para Produção → Produtos/Fichas que as usam.
 * Por ficha: resolver itens → produto → validar payload × revisão → salvar.
 * Não altera o motor de precificação.
 */
export async function executarImportacaoFichasLote(input: {
  cards: FichaLoteCard[];
  mapeamento: MapeamentoColunas;
  apenasProntas: boolean;
  persistencia: FuncoesPersistenciaFicha;
  onProgresso?: (atual: number, total: number, nomeFicha: string) => void;
}): Promise<ResumoFichasLote> {
  const inicio = performance.now();
  const produtosCriados = new Map<string, string>();
  const insumosCriados = new Map<string, string>();
  const insumosContabilizados = new Set<string>();

  let ingredientesProcessados = 0;
  let ingredientesCriados = 0;
  let ingredientesReutilizados = 0;
  let ingredientesIgnorados = 0;
  let produtosCriadosCount = 0;
  let fichasImportadas = 0;
  let fichasPendentes = 0;
  let fichasComErro = 0;
  const detalhesErros: Array<{ nome: string; mensagem: string }> = [];
  const cardsApos: FichaLoteCard[] = [];

  const ordenados = ordenarPorDependencia(input.cards);

  const candidatos = input.apenasProntas
    ? ordenados.filter((c) => fichaLoteEstaPronta(c))
    : ordenados.filter((c) => c.status !== 'erro' && c.status !== 'ignorada');

  const total = Math.max(candidatos.length, 1);
  let atual = 0;

  for (const card of ordenados) {
    if (input.apenasProntas && !fichaLoteEstaPronta(card)) {
      if (card.status !== 'erro') fichasPendentes += 1;
      else fichasComErro += 1;
      cardsApos.push(card);
      continue;
    }

    if (card.status === 'erro' || card.status === 'ignorada') {
      if (card.status === 'erro') fichasComErro += 1;
      cardsApos.push(card);
      continue;
    }

    if (
      card.produtoSemelhante &&
      card.decisaoProdutoAusente !== 'criar' &&
      !(card.decisaoProdutoAusente === 'selecionar' && card.produtoSelecionadoId)
    ) {
      fichasPendentes += 1;
      cardsApos.push(card);
      continue;
    }

    const linhas = aplicarDecisoesNasLinhas(card, input.mapeamento);
    atual += 1;
    input.onProgresso?.(atual, total, card.nomeProduto);

    try {
      const itensResolvidos: FichaTecnicaUpsertApi['itens'] = [];
      const itensSemVinculo: string[] = [];

      for (const linha of linhas) {
        if (!linha.registro) continue;

        if (linha.decisaoInsumoAusente === 'ignorar') {
          const chaveIgn = normalizarTexto(
            linha.insumoAusenteNome ?? linha.registro.nomeInsumo,
          );
          if (chaveIgn && !insumosContabilizados.has(`ign:${chaveIgn}`)) {
            insumosContabilizados.add(`ign:${chaveIgn}`);
            ingredientesIgnorados += 1;
          }
          continue;
        }

        if (!linha.registro.quantidade || linha.registro.quantidade <= 0) {
          itensSemVinculo.push(
            `${linha.registro.nomeInsumo || 'item'} (quantidade inválida)`,
          );
          continue;
        }

        const chaveNome = normalizarTexto(linha.registro.nomeInsumo);
        const qtd = quantidadeFichaEmUnidadeBase(linha.registro);

        if (linha.registro.papelItem === 'preparo') {
          const preparoId =
            produtosCriados.get(chaveNome) ??
            input.persistencia.resolverProdutoId?.(chaveNome);
          if (!preparoId) {
            itensSemVinculo.push(linha.registro.nomeInsumo);
            continue;
          }
          itensResolvidos.push({
            tipoItem: 'PREPARO',
            preparoProdutoId: preparoId,
            quantidade: qtd,
          });
          ingredientesProcessados += 1;
          continue;
        }

        const insumoId =
          linha.insumoSelecionadoId ??
          insumosCriados.get(chaveNome) ??
          input.persistencia.resolverInsumoId?.(chaveNome);

        if (!insumoId) {
          // Causa raiz observada: embalagens sumiam aqui com `continue` silencioso
          itensSemVinculo.push(linha.registro.nomeInsumo);
          continue;
        }

        if (
          !insumosCriados.has(chaveNome) &&
          !insumosContabilizados.has(`reu:${chaveNome}`)
        ) {
          insumosContabilizados.add(`reu:${chaveNome}`);
          ingredientesReutilizados += 1;
        }

        itensResolvidos.push({
          tipoItem: linha.registro.papelItem === 'embalagem' ? 'EMBALAGEM' : 'INSUMO',
          insumoId,
          quantidade: qtd,
        });
        ingredientesProcessados += 1;
      }

      if (itensSemVinculo.length > 0) {
        fichasComErro += 1;
        detalhesErros.push({
          nome: card.nomeProduto,
          mensagem: `Itens sem vínculo no catálogo (não gravados): ${itensSemVinculo.join(', ')}.`,
        });
        cardsApos.push(card);
        continue;
      }

      const falhaPayload = validarPayloadContraRevisao(linhas, itensResolvidos);
      if (falhaPayload) {
        fichasComErro += 1;
        detalhesErros.push({ nome: card.nomeProduto, mensagem: falhaPayload });
        cardsApos.push(card);
        continue;
      }

      if (itensResolvidos.length === 0) {
        fichasComErro += 1;
        detalhesErros.push({
          nome: card.nomeProduto,
          mensagem: 'Nenhum item válido para montar a ficha.',
        });
        cardsApos.push(card);
        continue;
      }

      const rendInfo = rendimentoEfetivoParaCard(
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

      let produtoId =
        card.produtoIdExistente ??
        (card.decisaoProdutoAusente === 'selecionar' ? card.produtoSelecionadoId : undefined) ??
        produtosCriados.get(normalizarTexto(card.nomeProduto)) ??
        input.persistencia.resolverProdutoId?.(normalizarTexto(card.nomeProduto));

      if (!produtoId) {
        const podeCriar =
          card.decisaoProdutoAusente === 'criar' ||
          (!card.produtoSemelhante && (card.decisaoProdutoAusente ?? 'criar') === 'criar');

        if (!podeCriar || card.decisaoProdutoAusente === 'ignorar') {
          fichasPendentes += 1;
          detalhesErros.push({
            nome: card.nomeProduto,
            mensagem: card.produtoSemelhante
              ? `Produto semelhante encontrado: "${card.produtoSemelhante.nome}". Confirme vincular ou criar.`
              : 'Produto não cadastrado.',
          });
          cardsApos.push(card);
          continue;
        }

        const criado = await input.persistencia.criarProduto(
          payloadProdutoImportacaoFicha(card.nomeProduto, {
            rendimento: rendInfo.valor,
            tempo_producao: card.tempoPreparoConfirmado,
            tipo: ehBaseProducao(card) ? 'preparo' : undefined,
          }),
        );
        produtoId = criado.id;
        produtosCriados.set(normalizarTexto(card.nomeProduto), produtoId);
        produtosCriadosCount += 1;
      } else {
        produtosCriados.set(normalizarTexto(card.nomeProduto), produtoId);
      }

      await input.persistencia.salvarFicha(produtoId, { itens: itensResolvidos });

      // Validação pós-persistência (quando a API devolve a ficha)
      if (input.persistencia.obterFicha) {
        const gravada = await input.persistencia.obterFicha(produtoId);
        const embGravadas = gravada.itens.filter((i) => i.tipoItem === 'EMBALAGEM').length;
        const esperado = contarItensEstruturaisEsperados(linhas);
        if (embGravadas < esperado.embalagens) {
          fichasComErro += 1;
          detalhesErros.push({
            nome: card.nomeProduto,
            mensagem: `Após gravar, a ficha tem ${embGravadas} embalagem(ns); a revisão tinha ${esperado.embalagens}.`,
          });
          cardsApos.push(card);
          continue;
        }
      }

      fichasImportadas += 1;
      cardsApos.push({
        ...card,
        status: 'importada',
        produtoEncontrado: true,
        produtoIdExistente: produtoId,
      });
    } catch (err) {
      fichasComErro += 1;
      detalhesErros.push({
        nome: card.nomeProduto,
        mensagem: getApiErrorMessage(err),
      });
      cardsApos.push(card);
    }
  }

  const prontasParaPrecificar = cardsApos.filter(fichaProntaParaPrecificar).length;

  return {
    fichasAnalisadas: input.cards.length,
    fichasImportadas,
    fichasPendentes,
    fichasComErro,
    fichasProntasParaPrecificar: prontasParaPrecificar,
    fichasAindaPrecisamInformacao: Math.max(0, fichasImportadas - prontasParaPrecificar),
    ingredientesProcessados,
    ingredientesCriados,
    ingredientesReutilizados,
    ingredientesIgnorados,
    produtosCriados: produtosCriadosCount,
    tempoMs: Math.round(performance.now() - inicio),
    detalhesErros,
  };
}
