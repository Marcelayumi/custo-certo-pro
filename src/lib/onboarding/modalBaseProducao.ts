const STORAGE_PREFIX = 'custocerto:modal-base-producao:';

export function modalBaseProducaoDismissed(tenantId: string | null | undefined): boolean {
  if (!tenantId || typeof window === 'undefined') return false;
  return localStorage.getItem(`${STORAGE_PREFIX}${tenantId}`) === 'dismissed';
}

export function dismissModalBaseProducao(tenantId: string | null | undefined): void {
  if (!tenantId || typeof window === 'undefined') return;
  localStorage.setItem(`${STORAGE_PREFIX}${tenantId}`, 'dismissed');
}

export function deveExibirModalBaseProducao(tenantId: string | null | undefined): boolean {
  if (!tenantId) return true;
  return !modalBaseProducaoDismissed(tenantId);
}
