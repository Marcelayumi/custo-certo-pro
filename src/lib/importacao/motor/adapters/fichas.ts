import { sugerirMapeamentoColunas, colunaPorCampo } from '@/lib/importacao/mapeamentoColunas';
import type { AdapterImportacao } from '@/lib/importacao/motor/tiposMotor';
import {
  CAMPOS_FICHA,
  DEFINICAO_IMPORTACAO_FICHAS,
  type RegistroFichaImportacao,
} from '@/lib/importacao/tipos/fichas';
import {
  construirPreVisualizacaoFichas,
  type InsumoRefImportacao,
  type ProdutoRefImportacao,
} from '@/lib/importacao/validarFichas';
import {
  executarImportacaoFichas,
  type FuncoesPersistenciaFicha,
} from '@/lib/importacao/executarImportacaoFichas';
import { normalizarTexto } from '@/lib/importacao/texto';
import type { MapeamentoColunas, PlanilhaLida } from '@/lib/importacao/tiposImportacao';

function estimarContagensFichas(planilha: PlanilhaLida) {
  const sugestao = sugerirMapeamentoColunas(planilha.cabecalhos, DEFINICAO_IMPORTACAO_FICHAS);
  const { linhas: preview } = construirPreVisualizacaoFichas({
    linhas: planilha.linhas,
    mapeamento: sugestao.mapeamento,
    produtos: [],
    insumos: [],
    nomeProdutoPadrao: planilha.nomeArquivo?.replace(/\.[^.]+$/, '') || undefined,
  });
  const produtos = new Set(
    preview.filter((l) => l.registro).map((l) => normalizarTexto(l.registro!.nomeProduto)),
  );
  return { fichas: produtos.size };
}

function nomeProdutoPadraoDoContexto(
  mapeamento: MapeamentoColunas,
  contexto: Record<string, unknown>,
): string | undefined {
  const porCampo = colunaPorCampo(mapeamento);
  if (porCampo[CAMPOS_FICHA.produto]) return undefined;
  const deContexto =
    typeof contexto.nomeProdutoPadrao === 'string' ? contexto.nomeProdutoPadrao.trim() : '';
  if (deContexto) return deContexto;
  const arquivo =
    typeof contexto.nomeArquivo === 'string'
      ? contexto.nomeArquivo.replace(/\.[^.]+$/, '').trim()
      : '';
  return arquivo || undefined;
}

export const adapterImportacaoFichas: AdapterImportacao<RegistroFichaImportacao> = {
  id: 'fichas',
  definicao: DEFINICAO_IMPORTACAO_FICHAS,
  palavrasChaveCabecalho: ['produto', 'ingrediente', 'receita', 'quantidade'],
  pesoDeteccao: 1.15,
  estimarContagens: estimarContagensFichas,
  construirPreVisualizacao: ({ linhas, mapeamento, contexto }) => {
    const produtos = (contexto.produtosExistentes as ProdutoRefImportacao[]) ?? [];
    const insumos = (contexto.insumosExistentes as InsumoRefImportacao[]) ?? [];
    const { linhas: preview } = construirPreVisualizacaoFichas({
      linhas,
      mapeamento,
      produtos,
      insumos,
      nomeProdutoPadrao: nomeProdutoPadraoDoContexto(mapeamento, contexto),
    });
    return preview;
  },
  executar: async ({ linhas, contexto, onProgresso }) => {
    const persistencia = contexto.persistenciaFichas as FuncoesPersistenciaFicha;
    return executarImportacaoFichas({ linhas, persistencia, onProgresso });
  },
};
