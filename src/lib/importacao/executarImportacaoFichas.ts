import { getApiErrorMessage } from '@/lib/api/apiError';
import type { InsumoInput } from '@/hooks/useInsumos';
import type { ProdutoInput } from '@/hooks/useProducts';
import { payloadProdutoImportacaoFicha } from '@/lib/importacao/payloadProdutoFicha';
import type {
  LinhaPreVisualizacao,
  ResultadoImportacaoLinha,
  ResumoImportacao,
} from '@/lib/importacao/tiposImportacao';
import type { RegistroFichaImportacao } from '@/lib/importacao/tipos/fichas';
import {
  linhaFichaPodeImportar,
  quantidadeFichaEmUnidadeBase,
} from '@/lib/importacao/validarFichas';
import { normalizarTexto } from '@/lib/importacao/texto';
import type { FichaTecnicaUpsertApi } from '@/types/fichaTecnica';

export type FuncoesPersistenciaFicha = {
  criarProduto: (input: ProdutoInput) => Promise<{ id: string; nome: string }>;
  criarInsumo: (input: InsumoInput) => Promise<{ id: string; nome: string }>;
  salvarFicha: (produtoId: string, body: FichaTecnicaUpsertApi) => Promise<unknown>;
  /** Opcional: relê a ficha após gravar para validar embalagens persistidas. */
  obterFicha?: (produtoId: string) => Promise<FichaTecnicaUpsertApi>;
  resolverProdutoId?: (nomeNormalizado: string) => string | undefined;
  resolverInsumoId?: (nomeNormalizado: string) => string | undefined;
};
type GrupoFicha = {
  nomeProduto: string;
  produtoIdInicial?: string;
  linhas: LinhaPreVisualizacao<RegistroFichaImportacao>[];
};

/**
 * Agrupa linhas por produto e grava cada ficha técnica com vínculos por ID.
 * Ordem: ingredientes → produto → ficha.
 */

export async function executarImportacaoFichas(input: {
  linhas: LinhaPreVisualizacao<RegistroFichaImportacao>[];
  persistencia: FuncoesPersistenciaFicha;
  onProgresso?: (atual: number, total: number) => void;
}): Promise<{ resumo: ResumoImportacao; detalhes: ResultadoImportacaoLinha[] }> {
  const detalhes: ResultadoImportacaoLinha[] = [];
  const produtosCriados = new Map<string, string>();
  const insumosCriados = new Map<string, string>();
  const gruposMap = new Map<string, GrupoFicha>();

  for (const linha of input.linhas) {

    if (!linha.registro) {

      if (linha.status !== 'vazia') {
        detalhes.push({
          indice: linha.indice,
          nome: '',
          resultado: 'erro',
          mensagemErro: linha.avisos[0]?.mensagem ?? 'Registro inválido.',
        });
      }
      continue;
    }

    if (linha.decisaoProdutoAusente === 'ignorar' || linha.decisaoInsumoAusente === 'ignorar') {
      detalhes.push({
        indice: linha.indice,
        nome: `${linha.registro.nomeProduto} · ${linha.registro.nomeInsumo}`,
        resultado: 'ignorado',
      });
      continue;
    }

    if (!linhaFichaPodeImportar(linha) && linha.status !== 'ok') {

      if (!linhaFichaPodeImportar(linha)) {
        detalhes.push({
          indice: linha.indice,
          nome: `${linha.registro.nomeProduto} · ${linha.registro.nomeInsumo}`,
          resultado: 'erro',
          mensagemErro: linha.avisos[0]?.mensagem ?? 'Revise as decisões desta linha.',
        });
        continue;
      }
    }
    const chave = normalizarTexto(linha.registro.nomeProduto);
    const grupo = gruposMap.get(chave) ?? {
      nomeProduto: linha.registro.nomeProduto,
      produtoIdInicial: undefined,
      linhas: [],
    };
    grupo.linhas.push(linha);
    // Produto já existente (match exato) ou vínculo explícito ao semelhante

    if (!grupo.produtoIdInicial) {

      if (!linha.produtoAusenteNome && linha.duplicadoIdExistente) {
        grupo.produtoIdInicial = linha.duplicadoIdExistente;
      } else if (
        linha.decisaoProdutoAusente === 'selecionar' &&
        linha.duplicadoIdExistente
      ) {
        grupo.produtoIdInicial = linha.duplicadoIdExistente;
      }
    }
    gruposMap.set(chave, grupo);
  }
  const grupos = Array.from(gruposMap.values());
  const total = Math.max(grupos.length, 1);
  let atual = 0;

  for (const grupo of grupos) {

    try {
      // ——— 1. Resolver ingredientes ———
      const itens: FichaTecnicaUpsertApi['itens'] = [];

      for (const linha of grupo.linhas) {

        if (!linha.registro) continue;

        if (linha.decisaoInsumoAusente === 'ignorar') continue;
        let insumoId =
          linha.insumoSelecionadoId ??
          insumosCriados.get(normalizarTexto(linha.registro.nomeInsumo)) ??
          input.persistencia.resolverInsumoId?.(normalizarTexto(linha.registro.nomeInsumo));

        if (!insumoId && linha.insumoAusenteNome) {
          // Sem vínculo explícito: tenta reutilizar por nome. Nunca cria com dados da receita.
          insumoId = input.persistencia.resolverInsumoId?.(
            normalizarTexto(linha.registro.nomeInsumo),
          );
          if (insumoId) {
            insumosCriados.set(normalizarTexto(linha.registro.nomeInsumo), insumoId);
          }
        }

        if (!insumoId) {
          detalhes.push({
            indice: linha.indice,
            nome: `${grupo.nomeProduto} · ${linha.registro.nomeInsumo}`,
            resultado: 'erro',
            mensagemErro:
              'Ingrediente não resolvido. Cadastre com dados de compra ou vincule um existente na revisão.',
          });
          continue;
        }
        itens.push({
          tipoItem: 'INSUMO',
          insumoId,
          quantidade: quantidadeFichaEmUnidadeBase(linha.registro),
        });
        detalhes.push({
          indice: linha.indice,
          nome: `${grupo.nomeProduto} · ${linha.registro.nomeInsumo}`,
          resultado: 'importado',
        });
      }

      if (itens.length === 0) {
        detalhes.push({
          indice: grupo.linhas[0]?.indice ?? 0,
          nome: grupo.nomeProduto,
          resultado: 'erro',
          mensagemErro: 'Nenhum item válido para montar a ficha técnica.',
        });
        atual += 1;
        input.onProgresso?.(atual, total);
        continue;
      }
      // ——— 2. Resolver / criar produto ———
      let produtoId =
        grupo.produtoIdInicial ??
        produtosCriados.get(normalizarTexto(grupo.nomeProduto)) ??
        input.persistencia.resolverProdutoId?.(normalizarTexto(grupo.nomeProduto));

      if (!produtoId) {
        const precisaCriar = grupo.linhas.some(
          (l) =>
            l.produtoAusenteNome &&
            (l.decisaoProdutoAusente === 'criar' ||
              (!l.duplicadoNomeExistente && (l.decisaoProdutoAusente ?? 'criar') === 'criar')),
        );
        const temSemelhantePendente = grupo.linhas.some(
          (l) =>
            l.produtoAusenteNome &&
            l.duplicadoNomeExistente &&
            l.decisaoProdutoAusente !== 'criar' &&
            l.decisaoProdutoAusente !== 'selecionar',
        );

        if (temSemelhantePendente || !precisaCriar) {

          for (const linha of grupo.linhas) {
            detalhes.push({
              indice: linha.indice,
              nome: grupo.nomeProduto,
              resultado: 'erro',
              mensagemErro: temSemelhantePendente
                ? 'Produto semelhante encontrado. Confirme vincular ou criar novo.'
                : 'Produto não cadastrado. Escolha criar o produto ou ignore a linha.',
            });
          }
          atual += 1;
          input.onProgresso?.(atual, total);
          continue;
        }
        const criado = await input.persistencia.criarProduto(
          payloadProdutoImportacaoFicha(grupo.nomeProduto),
        );
        produtoId = criado.id;
        produtosCriados.set(normalizarTexto(grupo.nomeProduto), produtoId);
      }
      // ——— 3. Salvar ficha com relacionamentos por ID ———
      await input.persistencia.salvarFicha(produtoId, { itens });

    } catch (err) {

      for (const linha of grupo.linhas) {
        detalhes.push({
          indice: linha.indice,
          nome: grupo.nomeProduto,
          resultado: 'erro',
          mensagemErro: getApiErrorMessage(err),
        });
      }
    }
    atual += 1;
    input.onProgresso?.(atual, total);
  }
  const porIndice = new Map<number, ResultadoImportacaoLinha>();

  for (const d of detalhes) {
    const prev = porIndice.get(d.indice);

    if (!prev || (prev.resultado !== 'erro' && d.resultado === 'erro')) {
      porIndice.set(d.indice, d);
    } else if (!prev) {
      porIndice.set(d.indice, d);
    }
  }
  const detalhesFinais = Array.from(porIndice.values());
  const resumo: ResumoImportacao = {
    importados: detalhesFinais.filter((d) => d.resultado === 'importado').length,
    atualizados: detalhesFinais.filter((d) => d.resultado === 'atualizado').length,
    ignorados: detalhesFinais.filter((d) => d.resultado === 'ignorado').length,
    erros: detalhesFinais.filter((d) => d.resultado === 'erro').length,
    detalhesErros: detalhesFinais
      .filter((d) => d.resultado === 'erro')
      .map((d) => ({
        indice: d.indice,
        nome: d.nome,
        mensagem: d.mensagemErro ?? 'Erro desconhecido',
      })),
  };

  return { resumo, detalhes: detalhesFinais };
}
