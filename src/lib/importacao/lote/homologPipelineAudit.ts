/**

 * Auditoria temporária do pipeline de importação (homologação).

 * Prefixo: [HOMOLOG-IMPORT] PIPELINE

 * Remover após causa raiz confirmada.

 */



import { homologLog, homologWarn } from '@/lib/importacao/lote/homologImportLog';



export type PipelineDescartes = {

  nome: string;

  regra: string;

  motivo: string;

};



export function logPipelineEtapa(

  etapa: string,

  dados: {

    qtd: number;

    nomes?: string[];

    descartes?: PipelineDescartes[];

    extra?: Record<string, unknown>;

  },

): void {

  homologLog(`PIPELINE · ${etapa}`, {

    quantidade: dados.qtd,

    nomes: dados.nomes ?? [],

    descartes: dados.descartes ?? [],

    ...(dados.extra ?? {}),

  });

  if (dados.descartes && dados.descartes.length > 0) {

    for (const d of dados.descartes) {

      homologWarn(`PIPELINE · DESCARTE · ${etapa}`, {

        nomeFicha: d.nome,

        regra: d.regra,

        motivo: d.motivo,

      });

    }

  }

}



export function logPipelineErro(etapa: string, err: unknown): void {

  const error = err instanceof Error ? err : new Error(String(err));

  homologWarn(`PIPELINE · ERRO · ${etapa}`, {

    message: error.message,

    name: error.name,

    stack: error.stack ?? '(sem stack)',

  });

  // eslint-disable-next-line no-console

  console.error('[HOMOLOG-IMPORT] PIPELINE · ERRO COMPLETO ·', etapa, error);

}


