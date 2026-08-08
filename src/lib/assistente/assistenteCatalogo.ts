/**
 * Modelo compartilhado do Assistente Inteligente.
 *
 * Estrutura única em todos os módulos (apenas apresentação):
 * 1. Resumo (contagens)
 * 2. Pendências — obrigatórias / incompletas
 * 3. Recomendações — qualidade / orientação
 * 4. Conquistas — o que já está correto (geradas pelo estado, nunca fixas)
 *
 * Ordem de exibição sempre: Pendências → Recomendações → Conquistas.
 * Grupos vazios não são exibidos.
 */

export type NaturezaItemAssistente = 'pendencia' | 'recomendacao';

export type SeveridadeItemAssistente = 'critical' | 'attention' | 'neutral' | 'positive';

/** Módulo proprietário — evita misturar conquistas/pendências entre telas. */
export type ModuloAssistente =
  | 'produtos'
  | 'ingredientes'
  | 'embalagens'
  | 'ficha-tecnica'
  | 'precificacao'
  | 'custos'
  | 'metas'
  | 'relatorios'
  | 'importacao'
  | 'dashboard';

export type PendenciaAssistenteCatalogo = {
  id: string;
  texto: string;
  tituloModal: string;
  quantidade: number;
  /** Ex.: "6 produtos" ou "2 fichas". */
  rotuloQuantidade: string;
  /**
   * Por que isso importa / como resolver.
   * Toda pendência e recomendação deve ensinar o usuário.
   */
  justificativa?: string;
  ctaRotulo: string;
  /** Se false, aparece só no modal. */
  exibirNoResumo?: boolean;
  /**
   * Pendência = precisa resolver. Recomendação = sugestão inteligente.
   * Default: 'pendencia' (compatibilidade com módulos que ainda não classificam).
   */
  natureza?: NaturezaItemAssistente;
  /** Visual: pendências críticas usam critical; recomendações usam attention. */
  severidade?: SeveridadeItemAssistente;
  modulo?: ModuloAssistente;
};

/**
 * Conquista gerada pelo estado atual (nunca mensagem estática genérica).
 * Extensível: novas conquistas = novo id + condição 100% verdadeira no módulo.
 */
export type ConquistaAssistenteCatalogo = {
  id: string;
  /** Celebração discreta — sem "Parabéns!" ou tom infantil. */
  texto: string;
  /** Menor número = maior prioridade na exibição. Default 100. */
  prioridade?: number;
  modulo?: ModuloAssistente;
};

export type ProgressoAssistenteCatalogo = {
  percentual: number;
  rotulo: string;
  detalhe: string;
};

export type ResumoAssistenteCatalogo = {
  semantico: 'positive' | 'attention';
  titulo: string;
  mensagemPrincipal: string;
  pendencias: PendenciaAssistenteCatalogo[];
  /** Conquistas do módulo (já priorizadas / limitadas pelo construtor). */
  conquistas?: ConquistaAssistenteCatalogo[];
  progresso?: ProgressoAssistenteCatalogo;
  tituloModal?: string;
  contagemPendencias?: number;
  contagemRecomendacoes?: number;
  contagemConquistas?: number;
};

/** Limite para evitar poluição visual. */
export const MAX_CONQUISTAS_ASSISTENTE = 4;

export function naturezaItemAssistente(
  item: Pick<PendenciaAssistenteCatalogo, 'natureza'>,
): NaturezaItemAssistente {
  return item.natureza ?? 'pendencia';
}

/** Remove duplicatas por id (primeira ocorrência vence). */
export function deduplicarItensAssistente<T extends { id: string }>(itens: T[]): T[] {
  const vistos = new Set<string>();
  const out: T[] = [];
  for (const item of itens) {
    if (vistos.has(item.id)) continue;
    vistos.add(item.id);
    out.push(item);
  }
  return out;
}

export function separarItensAssistente(
  itens: PendenciaAssistenteCatalogo[],
): {
  pendencias: PendenciaAssistenteCatalogo[];
  recomendacoes: PendenciaAssistenteCatalogo[];
} {
  const unicos = deduplicarItensAssistente(itens);
  const pendencias: PendenciaAssistenteCatalogo[] = [];
  const recomendacoes: PendenciaAssistenteCatalogo[] = [];
  for (const item of unicos) {
    if (naturezaItemAssistente(item) === 'recomendacao') {
      recomendacoes.push(item);
    } else {
      pendencias.push(item);
    }
  }
  return { pendencias, recomendacoes };
}

export function contarNaturezasAssistente(itens: PendenciaAssistenteCatalogo[]): {
  pendencias: number;
  recomendacoes: number;
} {
  const { pendencias, recomendacoes } = separarItensAssistente(itens);
  return { pendencias: pendencias.length, recomendacoes: recomendacoes.length };
}

/**
 * Prioriza e limita conquistas (máx. 4 por padrão).
 * Só inclui conquistas cuja condição já foi avaliada pelo módulo (100% verdadeiro).
 */
export function priorizarConquistasAssistente(
  conquistas: ConquistaAssistenteCatalogo[],
  limite = MAX_CONQUISTAS_ASSISTENTE,
): ConquistaAssistenteCatalogo[] {
  const unicos = deduplicarItensAssistente(conquistas);
  return [...unicos]
    .sort((a, b) => (a.prioridade ?? 100) - (b.prioridade ?? 100))
    .slice(0, Math.max(0, limite));
}

/** Ex.: "2 pendências · 3 recomendações · 5 conquistas" (omite zeros). */
export function montarResumoContagensAssistente(input: {
  pendencias: number;
  recomendacoes: number;
  conquistas?: number;
}): string {
  const partes: string[] = [];
  if (input.pendencias > 0) {
    partes.push(
      input.pendencias === 1 ? '1 pendência' : `${input.pendencias} pendências`,
    );
  }
  if (input.recomendacoes > 0) {
    partes.push(
      input.recomendacoes === 1
        ? '1 recomendação'
        : `${input.recomendacoes} recomendações`,
    );
  }
  const nConq = input.conquistas ?? 0;
  if (nConq > 0) {
    partes.push(nConq === 1 ? '1 conquista' : `${nConq} conquistas`);
  }
  return partes.join(' · ');
}

export function pendenciasResumoCard(
  resumo: ResumoAssistenteCatalogo,
): PendenciaAssistenteCatalogo[] {
  return separarItensAssistente(
    resumo.pendencias.filter((p) => p.exibirNoResumo !== false),
  ).pendencias.concat(
    separarItensAssistente(
      resumo.pendencias.filter((p) => p.exibirNoResumo !== false),
    ).recomendacoes,
  );
}

/**
 * Itens do card na ordem oficial:
 * Pendências → Recomendações → Conquistas (sem duplicar).
 */
export function itensResumoCardOrdenados(
  resumo: ResumoAssistenteCatalogo,
): {
  pendencias: PendenciaAssistenteCatalogo[];
  recomendacoes: PendenciaAssistenteCatalogo[];
  conquistas: ConquistaAssistenteCatalogo[];
} {
  const visiveis = resumo.pendencias.filter((p) => p.exibirNoResumo !== false);
  const { pendencias, recomendacoes } = separarItensAssistente(visiveis);
  const conquistas = priorizarConquistasAssistente(resumo.conquistas ?? []);
  return { pendencias, recomendacoes, conquistas };
}

export function rotuloQuantidadePendencia(
  quantidade: number,
  singular = 'produto',
  plural = 'produtos',
): string {
  return quantidade === 1 ? `1 ${singular}` : `${quantidade} ${plural}`;
}
