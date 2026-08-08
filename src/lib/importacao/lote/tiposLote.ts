/**
 * Tipos do processamento em lote de fichas técnicas.
 * Linhas de planilhas/abas são agrupadas por produto (coluna Produto).
 */

import type { UnidadeCompra } from '@/lib/insumos/compraInsumo';
import type { DescarteImportacao } from '@/lib/importacao/descartesImportacao';
import type {
  DecisaoInsumoAusente,
  DecisaoProdutoAusente,
  LinhaPreVisualizacao,
  MapeamentoColunas,
  PlanilhaLida,
} from '@/lib/importacao/tiposImportacao';
import type { RegistroFichaImportacao } from '@/lib/importacao/tipos/fichas';

export type OrigemItemImportacao = 'arquivo' | 'aba' | 'zip';

export type ItemImportacao = {
  id: string;
  /** Nome do arquivo original (ou do ZIP de origem). */
  nomeArquivo: string;
  /** Nome da aba, quando aplicável. */
  nomeAba?: string;
  /** Referência auxiliar — não usado como nome do produto. */
  nomeProdutoSugerido: string;
  origem: OrigemItemImportacao;
  planilha: PlanilhaLida;
  /** Interpretação semântica da aba (rendimento, tempo, custos indiretos…). */
  interpretacaoReceita?: import('@/lib/importacao/lote/interpretarEstruturaReceita').InterpretacaoEstruturaReceita;
};

export type LinhaFichaLote = LinhaPreVisualizacao<RegistroFichaImportacao> & {
  /** Número da linha na planilha (1-based, excluindo cabeçalho). */
  numeroLinhaPlanilha: number;
  nomeAbaOrigem?: string;
};

export type PendenciaFichaLote =
  | { tipo: 'produto-inexistente'; nome: string }
  | { tipo: 'produto-semelhante'; nome: string; semelhanteId: string; semelhanteNome: string }
  | { tipo: 'insumo-inexistente'; nome: string }
  | { tipo: 'campo-obrigatorio'; mensagem: string; numeroLinha?: number }
  | { tipo: 'valor-invalido'; mensagem: string; numeroLinha?: number }
  | { tipo: 'unidade-desconhecida'; mensagem: string; unidadeBruta?: string; numeroLinha?: number }
  | {
      tipo: 'unidade-incompativel';
      mensagem: string;
      nomeItem: string;
      unidadeUso?: string;
      unidadeCatalogo?: string;
      numeroLinha?: number;
    }
  | { tipo: 'rendimento-ausente'; mensagem: string }
  | { tipo: 'rendimento-ambiguo'; mensagem: string; valorSugerido: number }
  | { tipo: 'classificacao-receita'; mensagem: string };

export type StatusFichaLote = 'pronta' | 'pendente' | 'erro' | 'ignorada' | 'importada';

export type FichaLoteCard = {
  id: string;
  /** Chave estável do produto (nome normalizado). */
  itemId: string;
  nomeProduto: string;
  nomeArquivo: string;
  /** Abas de origem (informação auxiliar). */
  origensAbas: string[];
  linhas: LinhaFichaLote[];
  status: StatusFichaLote;
  pendencias: PendenciaFichaLote[];
  quantidadeIngredientes: number;
  quantidadeEmbalagens: number;
  produtoEncontrado: boolean;
  produtoIdExistente?: string;
  /** Produto cadastrado com nome muito parecido (exige confirmação). */
  produtoSemelhante?: { id: string; nome: string };
  produtoSelecionadoId?: string;
  decisaoProdutoAusente?: DecisaoProdutoAusente;
  /** Decisões por nome normalizado do insumo ausente. */
  decisoesInsumos: Record<
    string,
    { decisao: DecisaoInsumoAusente; insumoSelecionadoId?: string }
  >;
  /** Unidade corrigida por valor bruto normalizado (ex.: "gr" → "g"). */
  decisoesUnidades: Record<string, UnidadeCompra>;
  /** Interpretação semântica (transparência + persistência). */
  interpretacao?: import('@/lib/importacao/lote/interpretarEstruturaReceita').InterpretacaoEstruturaReceita;
  /** Rendimento confirmado/editado pelo usuário (sobrescreve detecção). */
  rendimentoConfirmado?: number | null;
  /** Tempo de preparo confirmado (minutos). */
  tempoPreparoConfirmado?: number | null;
  /** Produto Final × Base para Produção. */
  classificacaoReceita?: import('@/lib/importacao/lote/classificarTipoReceitaImportacao').ClassificacaoReceitaImportacao;
  /** Confirmação explícita do usuário (sobrescreve sugestão automática). */
  classificacaoConfirmada?: import('@/lib/importacao/lote/classificarTipoReceitaImportacao').TipoReceitaImportacao;
};

export type ResultadoConstrucaoFichasLote = {
  cards: FichaLoteCard[];
  /** Linhas sem produto — não geram ficha. */
  linhasOrfas: LinhaFichaLote[];
  /** Descartes rastreados (nunca silenciosos) durante a construção. */
  descartes?: DescarteImportacao[];
};

export type ResumoFichasLote = {
  fichasAnalisadas: number;
  fichasImportadas: number;
  fichasPendentes: number;
  fichasComErro: number;
  /** Importadas com dados estruturais suficientes para precificar com confiança. */
  fichasProntasParaPrecificar: number;
  /** Importadas, mas ainda com informação crítica pendente. */
  fichasAindaPrecisamInformacao: number;
  ingredientesProcessados: number;
  ingredientesCriados: number;
  ingredientesReutilizados: number;
  ingredientesIgnorados: number;
  produtosCriados: number;
  tempoMs: number;
  detalhesErros: Array<{ nome: string; mensagem: string }>;
  correcoesAutomaticas?: {
    quantidadePorExtenso: number;
    unidadesNormalizadas: number;
    quantidadeUnidadeSeparadas: number;
  };
};

export type ContextoValidacaoFichasLote = {
  produtos: Array<{ id: string; nome: string }>;
  insumos: Array<{ id: string; nome: string; unidade_base?: string }>;
  mapeamento: MapeamentoColunas;
};
