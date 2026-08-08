import type { QueryClient } from '@tanstack/react-query';
import { canaisVendaApiQueryKey, produtoPrecosCanalPorProdutoQueryKey } from '@/lib/canais/queryKeys';
import type { TenantId } from '@/lib/auth/tenantScope';

/** Invalida caches de canais globais e preços por produto após alteração de taxas. */
export async function invalidarCachesCanaisVenda(
  queryClient: QueryClient,
  tenantId: TenantId,
  produtoId?: string,
) {
  await queryClient.invalidateQueries({ queryKey: canaisVendaApiQueryKey(tenantId) });
  if (produtoId) {
    await queryClient.invalidateQueries({
      queryKey: produtoPrecosCanalPorProdutoQueryKey(tenantId, produtoId),
    });
    return;
  }
  await queryClient.invalidateQueries({
    predicate: (query) => {
      const key = query.queryKey;
      return Array.isArray(key) && key.includes('produto-precos-canal') && key.includes(tenantId);
    },
  });
}
