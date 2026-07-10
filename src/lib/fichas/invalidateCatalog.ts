import type { QueryClient } from '@tanstack/react-query';
import type { TenantId } from '@/lib/auth/tenantScope';
import {
  fichaTecnicaDetailQueryKey,
  technicalSheetsApiQueryKey,
} from '@/lib/fichas/queryKeys';
import { productsApiQueryKey } from '@/lib/products/queryKeys';

/** Invalida caches do catálogo após salvar/remover ficha. */
export function invalidateFichaCatalogQueries(
  queryClient: QueryClient,
  tenantId: TenantId,
  produtoId?: string,
) {
  queryClient.invalidateQueries({ queryKey: technicalSheetsApiQueryKey(tenantId) });
  queryClient.invalidateQueries({ queryKey: productsApiQueryKey(tenantId) });
  if (produtoId) {
    queryClient.invalidateQueries({
      queryKey: fichaTecnicaDetailQueryKey(tenantId, produtoId),
    });
  }
}
