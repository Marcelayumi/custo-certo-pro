/**
 * Métricas de sessão DEV — estabilização operacional do núcleo migrado.
 * Em produção: no-op (objeto vazio).
 */

import { resetLegacyObservabilityLog } from '@/lib/legacy/legacyObservability';

export type StabilizationMetricKey =
  | 'legacy_module_active'
  | 'legacy_deprecated_hook'
  | 'ficha_fallback_read'
  | 'ficha_save_supabase'
  | 'ficha_save_java'
  | 'dashboard_ficha_saved_refetch'
  | 'api_error';

const counts: Record<string, number> = {};

function inc(key: StabilizationMetricKey | string, delta = 1): void {
  if (!import.meta.env.DEV) return;
  counts[key] = (counts[key] ?? 0) + delta;
}

export function recordLegacyModuleActive(): void {
  inc('legacy_module_active');
}

export function recordLegacyDeprecatedHook(): void {
  inc('legacy_deprecated_hook');
}

export function recordFichaFallbackRead(): void {
  inc('ficha_fallback_read');
}

export function recordFichaSaveJava(): void {
  inc('ficha_save_java');
}

export function recordFichaSaveSupabase(): void {
  inc('ficha_save_supabase');
}

export function recordDashboardFichaSavedRefetch(): void {
  inc('dashboard_ficha_saved_refetch');
}

export function recordApiError(scope: string): void {
  inc(`api_error:${scope}`);
}

export function getStabilizationMetrics(): Record<string, number> {
  return { ...counts };
}

export function resetStabilizationMetrics(): void {
  for (const k of Object.keys(counts)) delete counts[k];
}

/** DEV: expõe no console para inspeção durante estabilização. */
export function printStabilizationReport(): void {
  if (!import.meta.env.DEV) return;
  const m = getStabilizationMetrics();
  const totalLegacy = (m.legacy_module_active ?? 0) + (m.legacy_deprecated_hook ?? 0);
  const totalFallback = (m.ficha_fallback_read ?? 0) + (m.ficha_save_supabase ?? 0);
  console.group('[CustoCerto estabilização] relatório de sessão');
  console.table(m);
  console.info(
    `Resumo: legado=${totalLegacy} | fallback=${totalFallback} | save_java=${m.ficha_save_java ?? 0} | dashboard_refetch=${m.dashboard_ficha_saved_refetch ?? 0}`
  );
  if (totalLegacy === 0 && totalFallback === 0) {
    console.info('Núcleo 100% Java nesta sessão (sem rollback/fallback registrado).');
  }
  console.groupEnd();
}

declare global {
  interface Window {
    __custoCertoStabilization?: {
      metrics: () => Record<string, number>;
      report: () => void;
      reset: () => void;
    };
  }
}

export function exposeStabilizationOnWindow(): void {
  if (!import.meta.env.DEV || typeof window === 'undefined') return;
  window.__custoCertoStabilization = {
    metrics: getStabilizationMetrics,
    report: printStabilizationReport,
    reset: () => {
      resetStabilizationMetrics();
      resetLegacyObservabilityLog();
    },
  };
}
