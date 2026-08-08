/**
 * Núcleo genérico da Central de Importação.
 * Preparado para insumos, produtos, fichas e futuros tipos (custos, clientes…).
 */

export type EtapaImportacao =
  | 'arquivo'
  | 'analise'
  | 'mapeamento'
  | 'correcoes'
  | 'previsualizacao'
  | 'importando'
  | 'resumo';

export type StatusLinhaImportacao =
  | 'ok'
  | 'campo-faltando'
  | 'valor-invalido'
  | 'unidade-desconhecida'
  | 'duplicado'
  | 'vazia'
  | 'insumo-nao-encontrado'
  | 'produto-nao-encontrado';

export type DecisaoDuplicado = 'atualizar' | 'ignorar' | 'criar-novo';

/** Decisão quando um ingrediente da ficha ainda não existe. */
export type DecisaoInsumoAusente = 'criar' | 'selecionar' | 'ignorar';

/** Decisão quando o produto da ficha ainda não existe. */
export type DecisaoProdutoAusente = 'criar' | 'ignorar' | 'selecionar';

export type CampoDestinoImportacao = {
  id: string;
  rotulo: string;
  obrigatorio: boolean;
  /** Se true, o campo pode ficar sem coluna mapeada. */
  opcional?: boolean;
};

export type DefinicaoTipoImportacao = {
  id: string;
  titulo: string;
  descricao: string;
  campos: CampoDestinoImportacao[];
  /** Cabeçalhos sugeridos por campo (normalizados). */
  sinonimosPorCampo: Record<string, string[]>;
};

export type PlanilhaLida = {
  nomeArquivo: string;
  cabecalhos: string[];
  /** Linhas de dados (sem cabeçalho). Cada item é mapa coluna → valor string. */
  linhas: Record<string, string>[];
  totalLinhasArquivo: number;
};

export type MapeamentoColunas = Record<string, string | null>;

export type AvisoLinhaImportacao = {
  codigo: StatusLinhaImportacao;
  mensagem: string;
};

export type LinhaPreVisualizacao<TRegistro> = {
  indice: number;
  registro: TRegistro | null;
  status: StatusLinhaImportacao;
  avisos: AvisoLinhaImportacao[];
  duplicadoIdExistente?: string;
  duplicadoNomeExistente?: string;
  duplicadoVersion?: number | null;
  decisaoDuplicado?: DecisaoDuplicado;
  /** Ficha: produto ainda não cadastrado. */
  produtoAusenteNome?: string;
  decisaoProdutoAusente?: DecisaoProdutoAusente;
  /** Ficha: ingrediente ainda não cadastrado. */
  insumoAusenteNome?: string;
  decisaoInsumoAusente?: DecisaoInsumoAusente;
  /** Quando o usuário escolhe selecionar um insumo existente. */
  insumoSelecionadoId?: string;
  /** Marcado após "Preparar importação" (cadastro já criado/reutilizado). */
  preparadoNaImportacao?: boolean;
  valoresOriginais: Record<string, string>;
};

export type ResultadoImportacaoLinha = {
  indice: number;
  nome: string;
  resultado: 'importado' | 'atualizado' | 'ignorado' | 'erro';
  mensagemErro?: string;
};

export type ResumoImportacao = {
  importados: number;
  atualizados: number;
  ignorados: number;
  erros: number;
  detalhesErros: Array<{ indice: number; nome: string; mensagem: string }>;
  /** Estatísticas das Correções Inteligentes aplicadas nesta sessão. */
  correcoesAutomaticas?: {
    quantidadePorExtenso: number;
    unidadesNormalizadas: number;
    quantidadeUnidadeSeparadas: number;
  };
};

export const TAMANHO_MAXIMO_ARQUIVO_BYTES = 5 * 1024 * 1024; // 5 MB

export const EXTENSOES_ACEITAS = ['.csv', '.xlsx'] as const;

export const ETAPAS_IMPORTACAO: Array<{ id: EtapaImportacao; rotulo: string }> = [
  { id: 'arquivo', rotulo: 'Arquivo' },
  { id: 'analise', rotulo: 'Análise' },
  { id: 'mapeamento', rotulo: 'Mapeamento' },
  { id: 'correcoes', rotulo: 'Correções' },
  { id: 'previsualizacao', rotulo: 'Revisão' },
  { id: 'importando', rotulo: 'Importação' },
  { id: 'resumo', rotulo: 'Resumo' },
];
