import type { AvaliacaoMediaUnidades } from '@/lib/dashboard/recomendacaoMediaUnidades';

import {

  MENSAGEM_RESUMO_ASSISTENTE,

  TITULO_ASSISTENTE,

  TITULO_PENDENCIA,

} from '@/lib/assistente/assistenteNomenclatura';



export type PendenciaAssistenteDashboardId =

  | 'sem-ficha'

  | 'em-risco'

  | 'media-vendas';



export type PrioridadePendenciaDashboard = 'alta' | 'importante' | 'recomendacao';



export type PendenciaAssistenteDashboard = {

  id: PendenciaAssistenteDashboardId;

  texto: string;

  ctaRotulo: string;

  prioridade: PrioridadePendenciaDashboard;

  quantidade: number;

  tituloModal: string;

  rotuloQuantidade: string;

  /**

   * Justificativa obrigatória em recomendações inteligentes.

   * Responde implicitamente: “Por que estou vendo esta recomendação?”

   */

  justificativa?: string;

};



export type GrupoPendenciasAssistenteDashboard = {

  prioridade: PrioridadePendenciaDashboard;

  titulo: string;

  pendencias: PendenciaAssistenteDashboard[];

};



export type ResumoAssistenteDashboard = {

  semantico: 'positive' | 'attention';

  titulo: string;

  mensagemPrincipal: string;

  tituloModal: string;

  grupos: GrupoPendenciasAssistenteDashboard[];

  /** Lista plana na ordem de prioridade (crítica → atenção → organização). */

  pendencias: PendenciaAssistenteDashboard[];

};



export type InputAssistenteDashboard = {

  produtosSemFicha: number;

  produtosEmRisco: number;

  /**

   * Resultado da avaliação inteligente da média de unidades.

   * Sem avaliação (ou estado ≠ inconsistente) → nenhuma recomendação de média.

   */

  recomendacaoMedia?: AvaliacaoMediaUnidades | null;

};



const TITULO_POR_PRIORIDADE: Record<PrioridadePendenciaDashboard, string> = {

  alta: 'Crítico',

  importante: 'Atenção',

  recomendacao: 'Organização',

};



const ORDEM_PRIORIDADE: PrioridadePendenciaDashboard[] = [

  'alta',

  'importante',

  'recomendacao',

];



function pluralProduto(quantidade: number): string {

  return quantidade === 1 ? 'produto' : 'produtos';

}



function rotuloQuantidade(quantidade: number): string {

  return quantidade === 1 ? '1 produto' : `${quantidade} produtos`;

}



function agruparPendencias(

  pendencias: PendenciaAssistenteDashboard[],

): GrupoPendenciasAssistenteDashboard[] {

  return ORDEM_PRIORIDADE.flatMap((prioridade) => {

    const itens = pendencias.filter((p) => p.prioridade === prioridade);

    if (itens.length === 0) return [];

    return [

      {

        prioridade,

        titulo: TITULO_POR_PRIORIDADE[prioridade],

        pendencias: itens,

      },

    ];

  });

}



function pendenciaMediaUnidades(

  avaliacao: AvaliacaoMediaUnidades | null | undefined,

): PendenciaAssistenteDashboard | null {

  if (!avaliacao || avaliacao.estado !== 'inconsistente') return null;

  if (!avaliacao.titulo || !avaliacao.justificativa) return null;



  return {

    id: 'media-vendas',

    prioridade: 'recomendacao',

    texto: avaliacao.titulo,

    justificativa: avaliacao.justificativa,

    ctaRotulo: 'Atualizar média',

    quantidade: 1,

    tituloModal: TITULO_PENDENCIA['media-vendas'],

    rotuloQuantidade: '1 ajuste sugerido',

  };

}



export function construirAssistenteDashboard(

  input: InputAssistenteDashboard,

): ResumoAssistenteDashboard {

  const pendencias: PendenciaAssistenteDashboard[] = [];



  // Crítico → Atenção → Organização

  if (input.produtosEmRisco > 0) {

    pendencias.push({

      id: 'em-risco',

      prioridade: 'alta',

      quantidade: input.produtosEmRisco,

      rotuloQuantidade: rotuloQuantidade(input.produtosEmRisco),

      tituloModal: TITULO_PENDENCIA['em-risco'],

      texto:

        input.produtosEmRisco === 1

          ? '1 produto com risco de prejuízo'

          : `${input.produtosEmRisco} ${pluralProduto(input.produtosEmRisco)} com risco de prejuízo`,

      justificativa:

        input.produtosEmRisco === 1

          ? 'Esse produto está sendo vendido com prejuízo ou com margem abaixo do ideal.'

          : 'Esses produtos estão sendo vendidos com prejuízo ou com margem abaixo do ideal.',

      ctaRotulo: 'Revisar preços',

    });

  }



  if (input.produtosSemFicha > 0) {

    pendencias.push({

      id: 'sem-ficha',

      prioridade: 'importante',

      quantidade: input.produtosSemFicha,

      rotuloQuantidade: rotuloQuantidade(input.produtosSemFicha),

      tituloModal: TITULO_PENDENCIA['sem-ficha'],

      texto:

        input.produtosSemFicha === 1

          ? '1 produto sem ficha técnica'

          : `${input.produtosSemFicha} ${pluralProduto(input.produtosSemFicha)} sem ficha técnica`,

      justificativa:

        input.produtosSemFicha === 1

          ? 'Sem ficha técnica o custo real não pode ser calculado.'

          : 'Sem ficha técnica o custo real desses produtos não pode ser calculado.',

      ctaRotulo: 'Criar fichas',

    });

  }



  const mediaPendencia = pendenciaMediaUnidades(input.recomendacaoMedia);

  if (mediaPendencia) {

    pendencias.push(mediaPendencia);

  }



  const possuiPendencias = pendencias.length > 0;

  const possuiCritico = input.produtosEmRisco > 0;



  return {

    semantico: possuiPendencias ? 'attention' : 'positive',

    titulo: TITULO_ASSISTENTE,

    tituloModal: 'Resolver pendências',

    mensagemPrincipal: possuiPendencias

      ? possuiCritico

        ? MENSAGEM_RESUMO_ASSISTENTE.critico

        : MENSAGEM_RESUMO_ASSISTENTE.atencao

      : MENSAGEM_RESUMO_ASSISTENTE.excelente,

    grupos: agruparPendencias(pendencias),

    pendencias,

  };

}


