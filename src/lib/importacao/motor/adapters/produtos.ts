import { sugerirMapeamentoColunas } from '@/lib/importacao/mapeamentoColunas';
import type { AdapterImportacao } from '@/lib/importacao/motor/tiposMotor';
import {
  DEFINICAO_IMPORTACAO_PRODUTOS,
  type RegistroProdutoImportacao,
} from '@/lib/importacao/tipos/produtos';
import {
  construirPreVisualizacaoProdutos,
  type ProdutoExistenteParaImportacao,
} from '@/lib/importacao/validarProdutos';
import {
  executarImportacaoProdutos,
  type FuncoesPersistenciaProduto,
} from '@/lib/importacao/executarImportacaoProdutos';
import type { PlanilhaLida } from '@/lib/importacao/tiposImportacao';

function estimarContagensProdutos(planilha: PlanilhaLida) {
  const sugestao = sugerirMapeamentoColunas(planilha.cabecalhos, DEFINICAO_IMPORTACAO_PRODUTOS);
  const preview = construirPreVisualizacaoProdutos({
    linhas: planilha.linhas,
    mapeamento: sugestao.mapeamento,
    existentes: [],
  });
  return { produtos: preview.filter((l) => l.registro).length };
}

export const adapterImportacaoProdutos: AdapterImportacao<RegistroProdutoImportacao> = {
  id: 'produtos',
  definicao: DEFINICAO_IMPORTACAO_PRODUTOS,
  palavrasChaveCabecalho: ['produto', 'preco de venda', 'categoria'],
  pesoDeteccao: 1,
  estimarContagens: estimarContagensProdutos,
  construirPreVisualizacao: ({ linhas, mapeamento, contexto }) => {
    const existentes = (contexto.produtosExistentes as ProdutoExistenteParaImportacao[]) ?? [];
    return construirPreVisualizacaoProdutos({ linhas, mapeamento, existentes });
  },
  executar: async ({ linhas, contexto, onProgresso }) => {
    const persistencia = contexto.persistenciaProdutos as FuncoesPersistenciaProduto;
    return executarImportacaoProdutos({ linhas, persistencia, onProgresso });
  },
};
