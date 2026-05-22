import { logApi } from '@/lib/api/config';
import type { InsumosDataSource } from '@/hooks/useInsumos';

export function logInsumoCatalogConsistency(input: {
  dataSource: InsumosDataSource;
  total: number;
  ingredientes: number;
  embalagens: number;
}): void {
  logApi(
    'insumo-catalog',
    `origem=${input.dataSource} | total=${input.total} | ingredientes=${input.ingredientes} | embalagens=${input.embalagens}`
  );
}

export function logInsumoFallbackActive(reason: string): void {
  logApi('insumo-catalog', `fallback Supabase ativo: ${reason}`);
}
