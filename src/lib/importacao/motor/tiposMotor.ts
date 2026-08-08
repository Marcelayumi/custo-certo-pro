/**
 * Contratos do motor único da Central de Importação.
 * Novos tipos (custos, clientes…) entram como adapters — sem mudar o fluxo.
 */

import type {
  DefinicaoTipoImportacao,
  LinhaPreVisualizacao,
  MapeamentoColunas,
  PlanilhaLida,
  ResumoImportacao,
  ResultadoImportacaoLinha,
} from '@/lib/importacao/tiposImportacao';

/** IDs conhecidos hoje; futuros adapters registram novos valores. */
export type TipoImportacaoId = 'insumos' | 'produtos' | 'fichas' | (string & {});

export type CandidatoTipoImportacao = {
  tipoId: TipoImportacaoId;
  titulo: string;
  score: number;
  motivos: string[];
};

export type ContagemAnalisePlanilha = {
  ingredientes: number;
  embalagens: number;
  produtos: number;
  fichas: number;
};

export type AnalisePlanilha = {
  planilha: PlanilhaLida;
  candidatos: CandidatoTipoImportacao[];
  /** Sugestão automática somente quando a confiança é alta e sem empate. */
  sugestaoAutomatica: TipoImportacaoId | null;
  precisaConfirmacao: boolean;
  contagens: ContagemAnalisePlanilha;
  mensagemAssistente: string;
  detalhes: string[];
};

export type ContextoPersistenciaImportacao = {
  /** Callbacks injetados pela UI (não acoplam o motor às APIs). */
  [chave: string]: unknown;
};

export type AdapterImportacao<TRegistro = unknown> = {
  id: TipoImportacaoId;
  definicao: DefinicaoTipoImportacao;
  /** Palavras-chave extras para detecção (além dos sinônimos dos campos). */
  palavrasChaveCabecalho?: string[];
  /** Peso relativo na detecção (default 1). */
  pesoDeteccao?: number;
  construirPreVisualizacao: (input: {
    linhas: Record<string, string>[];
    mapeamento: MapeamentoColunas;
    contexto: ContextoPersistenciaImportacao;
  }) => LinhaPreVisualizacao<TRegistro>[];
  executar: (input: {
    linhas: LinhaPreVisualizacao<TRegistro>[];
    contexto: ContextoPersistenciaImportacao;
    onProgresso?: (atual: number, total: number) => void;
  }) => Promise<{ resumo: ResumoImportacao; detalhes: ResultadoImportacaoLinha[] }>;
  /** Contagens amigáveis para a etapa de análise (opcional). */
  estimarContagens?: (planilha: PlanilhaLida) => Partial<ContagemAnalisePlanilha>;
};
