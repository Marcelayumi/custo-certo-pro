import type {
  IdConfigPreparacaoPrecificacao,
  ItemPreparacaoPrecificacao,
  ProgressoPreparacaoPrecificacao,
} from '@/lib/importacao/assistente/montarProgressoPreparacaoPrecificacao';

/**
 * Papel visual na condução do onboarding pós-importação.
 * Informação explica · Pendência alerta · Próxima ação conduz · Conclusão confirma.
 */
export type PapelConducaoPreparacao =
  | 'concluido'
  | 'proximo'
  | 'recomendado'
  | 'adiado';

export type ItemConducaoPreparacao = ItemPreparacaoPrecificacao & {
  papel: PapelConducaoPreparacao;
  etiqueta: string | null;
};

export type ConducaoPreparacaoPrecificacao = {
  itens: ItemConducaoPreparacao[];
  concluidas: number;
  total: number;
  completo: boolean;
  /** Próxima ação com CTA destacado (pula etapas adiadas). */
  proximaId: IdConfigPreparacaoPrecificacao | null;
};

/**
 * Aplica adiamentos de sessão (ex.: "Fazer depois" em custos fixos)
 * sem alterar a fonte persistida do progresso.
 */
export function montarConducaoPreparacaoPrecificacao(
  progresso: ProgressoPreparacaoPrecificacao,
  adiados: readonly IdConfigPreparacaoPrecificacao[] = [],
): ConducaoPreparacaoPrecificacao {
  const adiadoSet = new Set(adiados);
  const proxima = progresso.itens.find(
    (item) => !item.concluido && !adiadoSet.has(item.id),
  );

  const itens: ItemConducaoPreparacao[] = progresso.itens.map((item) => {
    if (item.concluido) {
      return {
        ...item,
        papel: 'concluido',
        etiqueta: 'Configurado',
      };
    }
    if (adiadoSet.has(item.id)) {
      return {
        ...item,
        papel: 'adiado',
        etiqueta:
          item.id === 'custos-fixos'
            ? 'Fazer depois — recomendado'
            : 'Fazer depois',
        rotuloPendente:
          item.id === 'custos-fixos'
            ? 'Custos fixos — fazer depois'
            : item.rotuloPendente,
      };
    }
    if (item.id === proxima?.id) {
      return {
        ...item,
        papel: 'proximo',
        etiqueta: 'Próximo passo',
        rotuloPendente: item.rotulo,
      };
    }
    return {
      ...item,
      papel: 'recomendado',
      etiqueta: item.id === 'custos-fixos' ? 'Recomendado' : null,
      rotuloPendente: item.rotulo,
      explicacao:
        item.id === 'custos-fixos'
          ? 'Inclua aluguel, energia, internet e outros custos da operação. Você também pode fazer isso depois na tela de Custos.'
          : item.explicacao,
    };
  });

  return {
    itens,
    concluidas: progresso.concluidas,
    total: progresso.total,
    completo: progresso.completo,
    proximaId: proxima?.id ?? null,
  };
}
