import { getApiErrorMessage } from '@/lib/api/apiError';
import type { FuncoesPersistenciaFicha } from '@/lib/importacao/executarImportacaoFichas';
import { payloadProdutoImportacaoFicha } from '@/lib/importacao/payloadProdutoFicha';
import { normalizarTexto } from '@/lib/importacao/texto';
import type { LinhaPreVisualizacao } from '@/lib/importacao/tiposImportacao';
import type { RegistroFichaImportacao } from '@/lib/importacao/tipos/fichas';
import { linhaFichaPodePreparar } from '@/lib/importacao/validarFichas';

export type ResumoPreparacaoFichas = {
  produtosCriados: number;
  insumosCriados: number;
  linhasPreparadas: number;
  erros: Array<{ indice: number; nome: string; mensagem: string }>;
};

/**
 * Etapa intermediária: cria produtos/insumos marcados, grava IDs nas linhas
 * e remove ausências — habilitando a importação definitiva das fichas.
 */
export async function prepararImportacaoFichas(input: {
  linhas: LinhaPreVisualizacao<RegistroFichaImportacao>[];
  persistencia: FuncoesPersistenciaFicha;
  onProgresso?: (atual: number, total: number) => void;
}): Promise<{
  linhas: LinhaPreVisualizacao<RegistroFichaImportacao>[];
  resumo: ResumoPreparacaoFichas;
}> {
  const produtosCriados = new Map<string, string>();
  const insumosCriados = new Map<string, string>();
  const erros: ResumoPreparacaoFichas['erros'] = [];
  let produtosCriadosCount = 0;
  let insumosCriadosCount = 0;

  const candidatas = input.linhas.filter(linhaFichaPodePreparar);
  const total = Math.max(candidatas.length, 1);
  let atual = 0;

  const resultado = [...input.linhas];

  const resolverProdutoId = async (
    linha: LinhaPreVisualizacao<RegistroFichaImportacao>,
  ): Promise<string | undefined> => {
    if (!linha.registro) return undefined;
    const chave = normalizarTexto(linha.registro.nomeProduto);

    if (!linha.produtoAusenteNome) {
      return (
        linha.duplicadoIdExistente ??
        produtosCriados.get(chave) ??
        input.persistencia.resolverProdutoId?.(chave)
      );
    }

    if (linha.decisaoProdutoAusente === 'selecionar' && linha.duplicadoIdExistente) {
      return linha.duplicadoIdExistente;
    }

    if (linha.decisaoProdutoAusente === 'criar' || !linha.duplicadoNomeExistente) {
      const ja = produtosCriados.get(chave);
      if (ja) return ja;
      const existente = input.persistencia.resolverProdutoId?.(chave);
      if (existente) {
        produtosCriados.set(chave, existente);
        return existente;
      }
      const criado = await input.persistencia.criarProduto(
        payloadProdutoImportacaoFicha(linha.registro.nomeProduto),
      );
      produtosCriados.set(chave, criado.id);
      produtosCriadosCount += 1;
      return criado.id;
    }

    return undefined;
  };

  const resolverInsumoId = async (
    linha: LinhaPreVisualizacao<RegistroFichaImportacao>,
  ): Promise<string | undefined> => {
    if (!linha.registro) return undefined;
    const chave = normalizarTexto(linha.registro.nomeInsumo);

    if (!linha.insumoAusenteNome) {
      return (
        linha.insumoSelecionadoId ??
        insumosCriados.get(chave) ??
        input.persistencia.resolverInsumoId?.(chave)
      );
    }

    if (linha.decisaoInsumoAusente === 'selecionar' && linha.insumoSelecionadoId) {
      return linha.insumoSelecionadoId;
    }

    // Nunca criar ingrediente a partir da quantidade da receita / preço fictício.
    // Cadastro novo só via modal com dados de compra (depois vinculado como 'selecionar').
    const ja = insumosCriados.get(chave);
    if (ja) return ja;
    const existente = input.persistencia.resolverInsumoId?.(chave);
    if (existente) {
      insumosCriados.set(chave, existente);
      return existente;
    }

    return undefined;
  };

  for (let i = 0; i < resultado.length; i += 1) {
    const linha = resultado[i];
    if (!linhaFichaPodePreparar(linha) || !linha.registro) continue;

    atual += 1;
    input.onProgresso?.(atual, total);

    try {
      const produtoId = await resolverProdutoId(linha);
      const insumoId = await resolverInsumoId(linha);

      if (linha.produtoAusenteNome && !produtoId) {
        erros.push({
          indice: linha.indice,
          nome: linha.registro.nomeProduto,
          mensagem: 'Não foi possível criar/vincular o produto.',
        });
        continue;
      }
      if (linha.insumoAusenteNome && !insumoId) {
        erros.push({
          indice: linha.indice,
          nome: linha.registro.nomeInsumo,
          mensagem: 'Não foi possível criar/vincular o ingrediente.',
        });
        continue;
      }

      const avisos = linha.avisos.filter(
        (a) => a.codigo !== 'produto-nao-encontrado' && a.codigo !== 'insumo-nao-encontrado',
      );

      resultado[i] = {
        ...linha,
        status: 'ok',
        avisos,
        produtoAusenteNome: undefined,
        decisaoProdutoAusente: undefined,
        insumoAusenteNome: undefined,
        decisaoInsumoAusente: undefined,
        duplicadoIdExistente: produtoId ?? linha.duplicadoIdExistente,
        insumoSelecionadoId: insumoId ?? linha.insumoSelecionadoId,
      };
    } catch (err) {
      erros.push({
        indice: linha.indice,
        nome: `${linha.registro.nomeProduto} · ${linha.registro.nomeInsumo}`,
        mensagem: getApiErrorMessage(err),
      });
    }
  }

  const linhasPreparadas = resultado.filter(
    (l, idx) =>
      l.status === 'ok' &&
      input.linhas[idx]?.status !== 'ok' &&
      (input.linhas[idx]?.produtoAusenteNome || input.linhas[idx]?.insumoAusenteNome),
  ).length;

  return {
    linhas: resultado,
    resumo: {
      produtosCriados: produtosCriadosCount,
      insumosCriados: insumosCriadosCount,
      linhasPreparadas,
      erros,
    },
  };
}
