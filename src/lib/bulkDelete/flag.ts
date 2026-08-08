/**
 * Exclusão em massa nas telas de catálogo.
 * Ativa por padrão; defina VITE_ENABLE_BULK_DELETE=false para desligar.
 */
export function isBulkDeleteEnabled(): boolean {
  const raw = import.meta.env.VITE_ENABLE_BULK_DELETE;
  if (raw === undefined || String(raw).trim() === '') return true;
  return String(raw).toLowerCase() === 'true';
}
