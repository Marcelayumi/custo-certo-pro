import type { ClassificacaoProLabore } from '@/lib/custos/analiseProLabore';

const STORAGE_PREFIX = 'custocerto:assistente-pro-labore:';

export type SnapshotAssistenteProLabore = {
  proLabore: number;
  classificacao: ClassificacaoProLabore;
  resultado: number | null;
};

export type PreferenciaAssistenteProLabore = {
  /** Preferência do usuário: manter card recolhido nas próximas visitas. */
  recolhido: boolean;
  snapshot: SnapshotAssistenteProLabore | null;
};

function storageKey(tenantId: string): string {
  return `${STORAGE_PREFIX}${tenantId}`;
}

export function carregarPreferenciaAssistenteProLabore(
  tenantId: string | null | undefined,
): PreferenciaAssistenteProLabore {
  if (!tenantId || typeof window === 'undefined') {
    return { recolhido: true, snapshot: null };
  }
  try {
    const raw = localStorage.getItem(storageKey(tenantId));
    if (!raw) return { recolhido: true, snapshot: null };
    const parsed = JSON.parse(raw) as PreferenciaAssistenteProLabore;
    return {
      recolhido: parsed.recolhido !== false,
      snapshot: parsed.snapshot ?? null,
    };
  } catch {
    return { recolhido: true, snapshot: null };
  }
}

export function salvarPreferenciaAssistenteProLabore(
  tenantId: string | null | undefined,
  preferencia: PreferenciaAssistenteProLabore,
): void {
  if (!tenantId || typeof window === 'undefined') return;
  try {
    localStorage.setItem(storageKey(tenantId), JSON.stringify(preferencia));
  } catch {
    /* quota / private mode */
  }
}

function resultadoMudouSignificativamente(
  anterior: number | null,
  atual: number | null,
): boolean {
  if (anterior == null && atual == null) return false;
  if (anterior == null || atual == null) return true;
  const delta = Math.abs(atual - anterior);
  if (delta < 1) return false;
  const base = Math.max(Math.abs(anterior), 1);
  return delta / base >= 0.1;
}

/** Mudança importante: pró-labore, classificação ou resultado do negócio. */
export function houveMudancaImportanteAssistenteProLabore(
  anterior: SnapshotAssistenteProLabore | null | undefined,
  atual: SnapshotAssistenteProLabore,
): boolean {
  if (!anterior) return false;
  if (Math.abs(anterior.proLabore - atual.proLabore) >= 0.01) return true;
  if (anterior.classificacao !== atual.classificacao) return true;
  return resultadoMudouSignificativamente(anterior.resultado, atual.resultado);
}
