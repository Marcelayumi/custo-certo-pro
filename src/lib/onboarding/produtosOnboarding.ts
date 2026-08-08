const STORAGE_PREFIX = 'custocerto:produtos-recomendacao-ingredientes:';

export function recomendacaoIngredientesDismissed(tenantId: string | null | undefined): boolean {
  if (!tenantId || typeof window === 'undefined') return false;
  return localStorage.getItem(`${STORAGE_PREFIX}${tenantId}`) === 'dismissed';
}

export function dismissRecomendacaoIngredientes(tenantId: string | null | undefined): void {
  if (!tenantId || typeof window === 'undefined') return;
  localStorage.setItem(`${STORAGE_PREFIX}${tenantId}`, 'dismissed');
}

export function deveExibirRecomendacaoIngredientes(
  tenantId: string | null | undefined,
  totalIngredientes: number,
): boolean {
  if (!tenantId || totalIngredientes > 0) return false;
  return !recomendacaoIngredientesDismissed(tenantId);
}
