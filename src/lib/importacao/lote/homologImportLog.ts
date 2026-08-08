/**
 * Logs temporários de homologação da Central de Importação.
 * Prefixo único para filtrar no DevTools: [HOMOLOG-IMPORT]
 * Remover após identificar a causa raiz da regressão.
 */

const PREFIX = '[HOMOLOG-IMPORT]';

export function homologLog(etapa: string, dados?: Record<string, unknown>): void {
  if (dados !== undefined) {
    // eslint-disable-next-line no-console
    console.log(PREFIX, etapa, dados);
  } else {
    // eslint-disable-next-line no-console
    console.log(PREFIX, etapa);
  }
}

export function homologWarn(etapa: string, dados?: Record<string, unknown>): void {
  if (dados !== undefined) {
    // eslint-disable-next-line no-console
    console.warn(PREFIX, etapa, dados);
  } else {
    // eslint-disable-next-line no-console
    console.warn(PREFIX, etapa);
  }
}
