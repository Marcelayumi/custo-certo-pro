/**
 * Logs do núcleo legado Supabase (somente DEV).
 * Produção: silencioso — rollback continua funcional sem ruído no console.
 */

import {
  recordLegacyDeprecatedHook,
  recordLegacyModuleActive,
} from '@/lib/legacy/stabilizationMetrics';

export type LegacyNucleoModule = 'produtos' | 'insumos' | 'fichas' | 'fichas-write' | 'produtos-taxas';

const loggedOnce = new Set<string>();

function logKey(module: LegacyNucleoModule, reason: string): string {
  return `${module}:${reason}`;
}

/** Uma vez por sessão/módulo+razão — evita spam no console. */
export function logLegacyModuleActive(module: LegacyNucleoModule, reason: string): void {
  if (!import.meta.env.DEV) return;
  const key = logKey(module, reason);
  if (loggedOnce.has(key)) return;
  loggedOnce.add(key);
  recordLegacyModuleActive();
  console.debug(`[CustoCerto legacy:${module}] módulo legado ativo — ${reason}`);
}

export function logLegacyDeprecatedUsage(hook: string, detail?: string): void {
  if (!import.meta.env.DEV) return;
  recordLegacyDeprecatedHook();
  const suffix = detail ? ` (${detail})` : '';
  console.debug(`[CustoCerto legacy] @deprecated ${hook}${suffix}`);
}

/** Reset para testes (DEV). */
export function resetLegacyObservabilityLog(): void {
  loggedOnce.clear();
}
