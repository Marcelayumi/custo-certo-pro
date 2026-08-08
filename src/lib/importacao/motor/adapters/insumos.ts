import { sugerirMapeamentoColunas } from '@/lib/importacao/mapeamentoColunas';
import type { AdapterImportacao } from '@/lib/importacao/motor/tiposMotor';
import { DEFINICAO_IMPORTACAO_INSUMOS, type RegistroInsumoImportacao } from '@/lib/importacao/tipos/insumos';
import {
  construirPreVisualizacaoInsumos,
  type InsumoExistenteParaImportacao,
} from '@/lib/importacao/validarInsumos';
import {
  executarImportacaoInsumos,
  type FuncoesPersistenciaInsumo,
} from '@/lib/importacao/executarImportacaoInsumos';
import type { PlanilhaLida } from '@/lib/importacao/tiposImportacao';

function estimarContagensInsumos(planilha: PlanilhaLida) {
  const sugestao = sugerirMapeamentoColunas(planilha.cabecalhos, DEFINICAO_IMPORTACAO_INSUMOS);
  const preview = construirPreVisualizacaoInsumos({
    linhas: planilha.linhas,
    mapeamento: sugestao.mapeamento,
    existentes: [],
  });
  let ingredientes = 0;
  let embalagens = 0;
  for (const linha of preview) {
    if (!linha.registro) continue;
    if (linha.registro.categoria === 'embalagem') embalagens += 1;
    else ingredientes += 1;
  }
  return { ingredientes, embalagens };
}

export const adapterImportacaoInsumos: AdapterImportacao<RegistroInsumoImportacao> = {
  id: 'insumos',
  definicao: DEFINICAO_IMPORTACAO_INSUMOS,
  palavrasChaveCabecalho: ['ingrediente', 'embalagem', 'quantidade', 'unidade', 'preco'],
  pesoDeteccao: 1,
  estimarContagens: estimarContagensInsumos,
  construirPreVisualizacao: ({ linhas, mapeamento, contexto }) => {
    const existentes = (contexto.insumosExistentes as InsumoExistenteParaImportacao[]) ?? [];
    return construirPreVisualizacaoInsumos({ linhas, mapeamento, existentes });
  },
  executar: async ({ linhas, contexto, onProgresso }) => {
    const persistencia = contexto.persistenciaInsumos as FuncoesPersistenciaInsumo;
    return executarImportacaoInsumos({ linhas, persistencia, onProgresso });
  },
};
