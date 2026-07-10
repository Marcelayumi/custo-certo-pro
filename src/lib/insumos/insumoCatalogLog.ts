import { logApi } from '@/lib/api/config';

export function logInsumoCatalogConsistency(input: {
  total: number;
  ingredientes: number;
  embalagens: number;
}): void {
  logApi(
    'insumo-catalog',
    `total=${input.total} | ingredientes=${input.ingredientes} | embalagens=${input.embalagens}`
  );
}
