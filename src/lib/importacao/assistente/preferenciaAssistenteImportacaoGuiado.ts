const STORAGE_PREFIX = 'custocerto:importacao-assistente-guiado:';

export type PreferenciaAssistenteImportacaoGuiado = {
  /** Usuário já concluiu ou pulou a introdução guiada. */
  concluido: boolean;
  atualizadoEm: string;
};

function storageKey(tenantId: string): string {
  return `${STORAGE_PREFIX}${tenantId}`;
}

export function carregarPreferenciaAssistenteImportacaoGuiado(
  tenantId: string | null | undefined,
): PreferenciaAssistenteImportacaoGuiado {
  if (!tenantId || typeof window === 'undefined') {
    return { concluido: false, atualizadoEm: '' };
  }
  try {
    const raw = localStorage.getItem(storageKey(tenantId));
    if (!raw) return { concluido: false, atualizadoEm: '' };
    const parsed = JSON.parse(raw) as PreferenciaAssistenteImportacaoGuiado;
    return {
      concluido: parsed.concluido === true,
      atualizadoEm: parsed.atualizadoEm ?? '',
    };
  } catch {
    return { concluido: false, atualizadoEm: '' };
  }
}

export function salvarPreferenciaAssistenteImportacaoGuiado(
  tenantId: string | null | undefined,
  preferencia: PreferenciaAssistenteImportacaoGuiado,
): void {
  if (!tenantId || typeof window === 'undefined') return;
  try {
    localStorage.setItem(storageKey(tenantId), JSON.stringify(preferencia));
  } catch {
    /* quota / private mode */
  }
}

export function marcarAssistenteImportacaoGuiadoConcluido(
  tenantId: string | null | undefined,
): void {
  salvarPreferenciaAssistenteImportacaoGuiado(tenantId, {
    concluido: true,
    atualizadoEm: new Date().toISOString(),
  });
}
