/**
 * Sessão de Importação — acompanhamento temporário na Central.
 * Não duplica regras dos módulos: apenas referencia e consulta resultados.
 */

export type ModuloOrigemSessaoImportacao =
  | 'ingredientes'
  | 'embalagens'
  | 'produtos'
  | 'fichas'
  | 'classificacao'
  | 'precificacao';

/**
 * Tipo de consulta ao módulo (revalidação).
 * Cada valor mapeia para uma função/predicado já existente nos módulos.
 */
export type ConsultaPendenciaSessao =
  | 'insumo-compra-incompleta' // compraInsumoEstaCompleta
  | 'produto-sem-categoria' // mesma regra do assistente de ficha (outros)
  | 'ficha-sem-rendimento' // calcularContagensAssistenteFicha.idsSemRendimento
  | 'ficha-revisar-unidade' // calcularContagensAssistenteFicha.idsRevisarUnidade
  | 'ficha-sem-embalagem' // calcularContagensAssistenteFicha.idsSemEmbalagem
  | 'classificacao-inteligente' // flag da própria sessão
  | 'snapshot-entidades'; // pendente enquanto qualquer entidadeId ainda existir no contexto de problema

export type PendenciaSessaoImportacao = {
  id: string;
  modulo: ModuloOrigemSessaoImportacao;
  titulo: string;
  justificativa: string;
  ctaRotulo: string;
  ctaRota: '/ingredientes' | '/produtos' | '/fichas-tecnicas' | '/importacao';
  consulta: ConsultaPendenciaSessao;
  /** IDs de entidades no módulo (insumos/produtos) — escopo da revalidação. */
  entidadeIds: string[];
  nomeProduto?: string;
};

export type MarcoSessaoImportacao = {
  id: string;
  rotulo: string;
  /** Marcos de importação começam concluídos; classificação pode iniciar pendente. */
  concluido: boolean;
  modulo?: ModuloOrigemSessaoImportacao;
};

export type SessaoImportacao = {
  id: string;
  tenantId: string;
  criadaEm: string;
  status: 'ativa' | 'concluida';
  /** Total de pendências no momento da criação (denominador do progresso). */
  totalPendenciasInicial: number;
  pendencias: PendenciaSessaoImportacao[];
  marcos: MarcoSessaoImportacao[];
  /** Escopo dos produtos tocados na importação. */
  produtosImportadosIds: string[];
  classificacaoConfirmada: boolean;
};

export type ItemChecklistGrupo = {
  id: string;
  rotulo: string;
  status: 'concluido' | 'pendente';
  modulo?: ModuloOrigemSessaoImportacao;
  pendenciasRestantes: number;
  itens: Array<{
    id: string;
    texto: string;
    justificativa: string;
    ctaRotulo: string;
    ctaRota: PendenciaSessaoImportacao['ctaRota'];
  }>;
};

export type ChecklistSessaoViewModel = {
  progresso: {
    resolvidas: number;
    total: number;
    restantes: number;
  };
  mensagemProgresso: string;
  grupos: ItemChecklistGrupo[];
  todasResolvidas: boolean;
};
