/**
 * Recomendação inteligente: média de unidades vendidas.
 *
 * Só deve gerar CTA quando houver justificativa baseada em dados reais.
 * Nunca usar regra fixa (“aparecer para todo mundo”).
 */

/** Diferença relativa mínima entre média cadastrada e real para considerar inconsistência. */
export const LIMIAR_DIFERENCA_RELATIVA_MEDIA = 0.2;

/** Quantidade mínima de meses com volume real para validar a comparação. */
export const MESES_MINIMOS_HISTORICO_MEDIA = 2;

export type EstadoRecomendacaoMediaUnidades =
  | 'sem-historico'
  | 'coerente'
  | 'inconsistente';

export type AvaliacaoMediaUnidades = {
  estado: EstadoRecomendacaoMediaUnidades;
  mediaCadastrada: number | null;
  mediaReal: number | null;
  /**
   * Explicação completa (responde “por que estou vendo isto?”).
   * Preenchida apenas no estado `inconsistente`.
   */
  justificativa: string | null;
  /**
   * Texto curto para o bullet do Assistente.
   * Preenchido apenas no estado `inconsistente`.
   */
  titulo: string | null;
  /**
   * Informação discreta opcional no estado `coerente` (sem CTA).
   * Por padrão permanece null — preferimos silêncio a ruído.
   */
  mensagemDiscreta: string | null;
};

export type InputAvaliacaoMediaUnidades = {
  /** Média cadastrada em Configuração / Custos. */
  mediaCadastrada: number | null | undefined;
  /**
   * Volumes reais por mês (unidades), do mais recente ao mais antigo ou em qualquer ordem.
   * Enquanto o produto não tiver essa série, passe `[]`.
   */
  volumesReaisMensais: number[];
};

function mediaDe(valores: number[]): number | null {
  const validos = valores.filter((v) => Number.isFinite(v) && v > 0);
  if (validos.length === 0) return null;
  return validos.reduce((acc, v) => acc + v, 0) / validos.length;
}

function formatarUnidades(valor: number): string {
  return Math.round(valor).toLocaleString('pt-BR');
}

/**
 * Avalia se a média cadastrada merece recomendação no Assistente.
 *
 * Estado 1 — sem-historico: usuário novo / sem dados → sem recomendação.
 * Estado 2 — coerente: histórico ok e média compatível → sem CTA.
 * Estado 3 — inconsistente: diferença significativa → recomendação com justificativa + CTA.
 */
export function avaliarRecomendacaoMediaUnidades(
  input: InputAvaliacaoMediaUnidades,
): AvaliacaoMediaUnidades {
  const cadastrada =
    input.mediaCadastrada != null && Number.isFinite(input.mediaCadastrada) && input.mediaCadastrada > 0
      ? Number(input.mediaCadastrada)
      : null;

  const volumesValidos = input.volumesReaisMensais.filter((v) => Number.isFinite(v) && v > 0);
  const mediaReal = mediaDe(volumesValidos);

  if (volumesValidos.length < MESES_MINIMOS_HISTORICO_MEDIA || mediaReal == null || cadastrada == null) {
    return {
      estado: 'sem-historico',
      mediaCadastrada: cadastrada,
      mediaReal,
      justificativa: null,
      titulo: null,
      mensagemDiscreta: null,
    };
  }

  const diferencaRelativa = Math.abs(mediaReal - cadastrada) / cadastrada;

  if (diferencaRelativa < LIMIAR_DIFERENCA_RELATIVA_MEDIA) {
    return {
      estado: 'coerente',
      mediaCadastrada: cadastrada,
      mediaReal,
      justificativa: null,
      titulo: null,
      mensagemDiscreta: null,
    };
  }

  return {
    estado: 'inconsistente',
    mediaCadastrada: cadastrada,
    mediaReal,
    titulo: 'Média de unidades inconsistente com as vendas reais',
    justificativa: [
      `A média cadastrada é de ${formatarUnidades(cadastrada)} unidades por mês.`,
      `Nos últimos meses sua média real foi de aproximadamente ${formatarUnidades(mediaReal)} unidades.`,
      'Isso pode estar afetando o cálculo do custo fixo por unidade.',
    ].join('\n'),
    mensagemDiscreta: null,
  };
}
