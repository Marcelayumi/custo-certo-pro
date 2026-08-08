/**
 * Mecanismo centralizado de descartes na Central de Importação.
 *
 * Princípio: nenhuma linha válida pode desaparecer em silêncio.
 * Todo descarte registra motivo técnico, mensagem amigável, impacto e CTA.
 *
 * Não altera regras financeiras, parser, roteador nem heurísticas de reconhecimento.
 */

export type MotivoDescarteImportacao =
  | 'linha-vazia'
  | 'agregacao-resumo'
  | 'ingrediente-nao-identificado'
  | 'produto-nao-identificado'
  | 'quantidade-ausente'
  | 'unidade-ausente'
  | 'sem-produto-e-sem-ingrediente';

export type EtapaDescarteImportacao =
  | 'previsualizacao-fichas'
  | 'agrupamento-lote'
  | 'mapeamento'
  | 'validacao';

export type CtaDescarteImportacao =
  | 'revisar-mapeamento'
  | 'revisar-ficha'
  | 'revisar-estrutura'
  | 'revisar-unidade'
  | 'revisar-quantidade'
  | 'nenhuma';

export type DescarteImportacao = {
  id: string;
  etapa: EtapaDescarteImportacao;
  motivoTecnico: MotivoDescarteImportacao;
  /** Número da linha na planilha (1-based com cabeçalho ≈ indice+2). */
  numeroLinha?: number;
  nomeAba?: string;
  nomeProduto?: string;
  /** Se true, a linha foi preservada como pendência (não sumiu). */
  linhaPreservada: boolean;
  mensagemAmigavel: string;
  explicacao: string;
  impacto: string;
  orientacao: string;
  cta: CtaDescarteImportacao;
  rotuloCta: string;
};

type TextosDescarte = Pick<
  DescarteImportacao,
  'mensagemAmigavel' | 'explicacao' | 'impacto' | 'orientacao' | 'cta' | 'rotuloCta'
>;

const TEXTOS: Record<MotivoDescarteImportacao, TextosDescarte> = {
  'linha-vazia': {
    mensagemAmigavel: 'Linha vazia ignorada.',
    explicacao: 'Encontramos uma linha sem conteúdo útil na planilha.',
    impacto: 'Ela não entra na importação e não gera pendência de revisão.',
    orientacao: 'Nenhuma ação necessária.',
    cta: 'nenhuma',
    rotuloCta: '',
  },
  'agregacao-resumo': {
    mensagemAmigavel: 'Linha de total ou subtotal não importada.',
    explicacao:
      'Identificamos uma linha de resumo (total, subtotal ou similar), que não é um item da receita.',
    impacto:
      'A importação continua normalmente, porém esta linha não vira ingrediente na ficha.',
    orientacao: 'Se era um item real, ajuste o texto da célula para o nome do ingrediente.',
    cta: 'revisar-ficha',
    rotuloCta: 'Revisar ficha',
  },
  'ingrediente-nao-identificado': {
    mensagemAmigavel: 'O ingrediente desta linha não pôde ser identificado.',
    explicacao:
      'Não encontramos o nome do ingrediente nesta linha — a coluna pode estar sem mapeamento ou vazia.',
    impacto:
      'A ficha permanece visível, porém esta linha não pode ser importada até o ingrediente ser identificado.',
    orientacao: 'Revise o mapeamento da coluna de ingrediente ou complete o nome na planilha.',
    cta: 'revisar-mapeamento',
    rotuloCta: 'Revisar mapeamento',
  },
  'produto-nao-identificado': {
    mensagemAmigavel: 'O produto desta linha não pôde ser determinado.',
    explicacao:
      'Não encontramos o nome do produto nesta linha nem um nome padrão da aba/arquivo.',
    impacto:
      'A linha não gera ficha automaticamente até o produto ser identificado.',
    orientacao: 'Inclua a coluna Produto ou revise a estrutura da planilha.',
    cta: 'revisar-estrutura',
    rotuloCta: 'Revisar estrutura da planilha',
  },
  'quantidade-ausente': {
    mensagemAmigavel: 'A quantidade desta linha não foi encontrada.',
    explicacao: 'A linha chegou sem quantidade utilizável na receita.',
    impacto:
      'A importação poderá continuar, porém o custo deste item permanecerá pendente até a quantidade ser informada.',
    orientacao: 'Revise a coluna de quantidade ou o valor nesta linha da ficha.',
    cta: 'revisar-quantidade',
    rotuloCta: 'Revisar quantidade',
  },
  'unidade-ausente': {
    mensagemAmigavel: 'A unidade utilizada nesta linha não foi identificada.',
    explicacao: 'Não encontramos uma unidade válida (g, kg, ml, L, un, etc.) nesta linha.',
    impacto:
      'A importação poderá continuar, porém o custo deste item permanecerá pendente até a unidade ser revisada.',
    orientacao: 'Revise a unidade na planilha ou no mapeamento de colunas.',
    cta: 'revisar-unidade',
    rotuloCta: 'Revisar unidade',
  },
  'sem-produto-e-sem-ingrediente': {
    mensagemAmigavel: 'Não foi possível identificar produto nem ingrediente nesta linha.',
    explicacao:
      'A linha tem algum conteúdo, mas sem produto e sem ingrediente reconhecíveis.',
    impacto: 'Ela fica registrada como pendência e não entra na ficha até ser corrigida.',
    orientacao: 'Revise o mapeamento e a estrutura das colunas da planilha.',
    cta: 'revisar-mapeamento',
    rotuloCta: 'Revisar mapeamento',
  },
};

let seqDescarte = 0;

export function textosDescarteImportacao(motivo: MotivoDescarteImportacao): TextosDescarte {
  return TEXTOS[motivo];
}

export function registrarDescarteImportacao(input: {
  etapa: EtapaDescarteImportacao;
  motivoTecnico: MotivoDescarteImportacao;
  numeroLinha?: number;
  nomeAba?: string;
  nomeProduto?: string;
  /** Default true quando a linha deve permanecer visível como pendência. */
  linhaPreservada?: boolean;
}): DescarteImportacao {
  const textos = textosDescarteImportacao(input.motivoTecnico);
  const preservadaPadrao =
    input.motivoTecnico !== 'linha-vazia' && input.motivoTecnico !== 'agregacao-resumo';
  seqDescarte += 1;
  return {
    id: `descarte-${input.motivoTecnico}-${seqDescarte}`,
    etapa: input.etapa,
    motivoTecnico: input.motivoTecnico,
    numeroLinha: input.numeroLinha,
    nomeAba: input.nomeAba,
    nomeProduto: input.nomeProduto,
    linhaPreservada: input.linhaPreservada ?? preservadaPadrao,
    ...textos,
  };
}

/** Descartes que devem aparecer como pendência na UI (não linhas vazias). */
export function descartesVisiveisNaRevisao(
  descartes: DescarteImportacao[],
): DescarteImportacao[] {
  return descartes.filter((d) => d.motivoTecnico !== 'linha-vazia');
}

export function descarteParaCartaoPendencia(d: DescarteImportacao): {
  id: string;
  nivel: 'atencao' | 'bloqueio';
  tipo: 'campo' | 'quantidade' | 'unidade';
  titulo: string;
  resumo: string;
  explicacao: string;
  impacto: string;
  ondeResolver: string[];
  contexto: {
    ingrediente: string;
    quantidade: string;
    unidade: string;
    numeroLinha?: number;
  };
} {
  const tipo: 'campo' | 'quantidade' | 'unidade' =
    d.motivoTecnico === 'quantidade-ausente'
      ? 'quantidade'
      : d.motivoTecnico === 'unidade-ausente'
        ? 'unidade'
        : 'campo';
  return {
    id: d.id,
    nivel: d.linhaPreservada ? 'bloqueio' : 'atencao',
    tipo,
    titulo: d.nomeProduto || d.nomeAba || 'Linha da planilha',
    resumo: d.mensagemAmigavel,
    explicacao: d.explicacao,
    impacto: d.impacto,
    ondeResolver: [d.orientacao, d.rotuloCta].filter(Boolean),
    contexto: {
      ingrediente: '—',
      quantidade: '—',
      unidade: '—',
      numeroLinha: d.numeroLinha,
    },
  };
}
