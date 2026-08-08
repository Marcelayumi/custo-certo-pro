import { getApiErrorMessage } from '@/lib/api/apiError';
import type {
  DecisaoDuplicado,
  LinhaPreVisualizacao,
  ResultadoImportacaoLinha,
  ResumoImportacao,
} from '@/lib/importacao/tiposImportacao';
import type { RegistroProdutoImportacao } from '@/lib/importacao/tipos/produtos';
import { linhaProdutoPodeImportar } from '@/lib/importacao/validarProdutos';
import type { ProdutoInput } from '@/hooks/useProducts';

export type FuncoesPersistenciaProduto = {
  criar: (input: ProdutoInput) => Promise<unknown>;
  atualizar: (
    input: ProdutoInput & { id: string; version?: number | null },
  ) => Promise<unknown>;
};

function paraProdutoInput(registro: RegistroProdutoImportacao): ProdutoInput {
  return {
    nome: registro.nome,
    tipo: registro.tipo,
    preco_venda: registro.precoVenda ?? 0,
    categoria: registro.categoria,
  };
}

/**
 * Importa produtos linha a linha. Preço ausente → cadastra com 0 (Assistente pede precificação depois).
 */
export async function executarImportacaoProdutos(input: {
  linhas: LinhaPreVisualizacao<RegistroProdutoImportacao>[];
  persistencia: FuncoesPersistenciaProduto;
  onProgresso?: (atual: number, total: number) => void;
}): Promise<{ resumo: ResumoImportacao; detalhes: ResultadoImportacaoLinha[] }> {
  const detalhes: ResultadoImportacaoLinha[] = [];
  const candidatas = input.linhas.filter(linhaProdutoPodeImportar);
  const total = candidatas.length;
  let atual = 0;

  for (const linha of input.linhas) {
    if (!linha.registro) {
      if (linha.status !== 'vazia') {
        detalhes.push({
          indice: linha.indice,
          nome: String(linha.valoresOriginais.Produto ?? linha.valoresOriginais.Nome ?? ''),
          resultado: 'erro',
          mensagemErro: linha.avisos[0]?.mensagem ?? 'Registro inválido.',
        });
      }
      continue;
    }

    if (!linhaProdutoPodeImportar(linha)) {
      if (linha.status === 'duplicado' && linha.decisaoDuplicado === 'ignorar') {
        detalhes.push({
          indice: linha.indice,
          nome: linha.registro.nome,
          resultado: 'ignorado',
        });
      } else if (linha.status !== 'ok') {
        detalhes.push({
          indice: linha.indice,
          nome: linha.registro.nome,
          resultado: 'erro',
          mensagemErro: linha.avisos[0]?.mensagem ?? 'Registro inválido.',
        });
      }
      continue;
    }

    const payload = paraProdutoInput(linha.registro);
    const decisao: DecisaoDuplicado | undefined = linha.decisaoDuplicado;

    try {
      if (linha.status === 'duplicado' && decisao === 'atualizar' && linha.duplicadoIdExistente) {
        await input.persistencia.atualizar({
          id: linha.duplicadoIdExistente,
          version: linha.duplicadoVersion,
          ...payload,
        });
        detalhes.push({
          indice: linha.indice,
          nome: linha.registro.nome,
          resultado: 'atualizado',
        });
      } else {
        await input.persistencia.criar(payload);
        detalhes.push({
          indice: linha.indice,
          nome: linha.registro.nome,
          resultado: 'importado',
        });
      }
    } catch (err) {
      detalhes.push({
        indice: linha.indice,
        nome: linha.registro.nome,
        resultado: 'erro',
        mensagemErro: getApiErrorMessage(err),
      });
    }

    atual += 1;
    input.onProgresso?.(atual, Math.max(total, 1));
  }

  const resumo: ResumoImportacao = {
    importados: detalhes.filter((d) => d.resultado === 'importado').length,
    atualizados: detalhes.filter((d) => d.resultado === 'atualizado').length,
    ignorados: detalhes.filter((d) => d.resultado === 'ignorado').length,
    erros: detalhes.filter((d) => d.resultado === 'erro').length,
    detalhesErros: detalhes
      .filter((d) => d.resultado === 'erro')
      .map((d) => ({
        indice: d.indice,
        nome: d.nome,
        mensagem: d.mensagemErro ?? 'Erro desconhecido',
      })),
  };

  return { resumo, detalhes };
}
