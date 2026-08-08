/**
 * Tipos do motor de Classificação Inteligente (pós-importação).
 * Preparado para complementar heurísticas com IA no futuro.
 */

export type ClassificacaoInteligenteSugerida =
  | 'doce'
  | 'salgado'
  | 'revenda'
  | 'base-producao';

export type ConfiancaClassificacaoInteligente = 'alta' | 'media' | 'baixa';

/**
 * Fonte da sugestão — facilita trocar/complementar por IA depois.
 * `estrutura` sempre tem prioridade sobre `nome` / `ia`.
 */
export type FonteClassificacaoInteligente =
  | 'estrutura'
  | 'nome'
  | 'heuristica-revenda'
  | 'confirmacao-usuario'
  | 'ia'; // reservado

export type ProdutoEntradaClassificacaoInteligente = {
  id: string;
  nome: string;
  /** Tem ficha técnica no catálogo / lote. */
  temFicha: boolean;
  /** Embalagem de venda vinculada na ficha (reduz confiança de Base). */
  possuiEmbalagem?: boolean;
  /**
   * Nomes das fichas/produtos que usam este como componente.
   * Estrutura do sistema — peso máximo.
   */
  usadoEmFichas?: string[];
  tipoAtual?: string;
  categoriaAtual?: string | null;
};

export type SugestaoClassificacaoInteligente = {
  produtoId: string;
  nome: string;
  sugestao: ClassificacaoInteligenteSugerida;
  /** Escolha editável pelo usuário (inicia igual à sugestão). */
  escolha: ClassificacaoInteligenteSugerida;
  confianca: ConfiancaClassificacaoInteligente;
  motivo: string;
  usadoEmFichas: string[];
  fonte: FonteClassificacaoInteligente;
  /** true = nunca aplicar sem revisão explícita quando confiança baixa/média. */
  precisaConfirmacao: boolean;
};

export type ResultadoClassificacaoInteligente = {
  sugestoes: SugestaoClassificacaoInteligente[];
  /** Timestamp da análise (auditoria / futuro). */
  analisadoEm: string;
};
