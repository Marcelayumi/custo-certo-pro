import type { QueryClient } from '@tanstack/react-query';
import type { TenantId } from '@/lib/auth/tenantScope';
import { buildConfiguracaoNegocioUpdateApi } from '@/lib/api/custoMappers';
import {
  fetchConfiguracaoNegocio,
  updateConfiguracaoNegocio,
} from '@/services/api/configuracaoNegocioService';
import type { ConfiguracaoNegocioApi } from '@/types/custo';
import { configuracaoNegocioApiQueryKey } from '@/lib/custos/queryKeys';

export type ConfiguracaoNegocioPartial = Parameters<
  typeof buildConfiguracaoNegocioUpdateApi
>[1];

const updateChains = new Map<string, Promise<ConfiguracaoNegocioApi | void>>();

/**
 * Busca a configuração mais recente, aplica o partial e atualiza o cache com a resposta (nova version).
 */
export function atualizarConfiguracaoNegocioSerializado(
  queryClient: QueryClient,
  tenantId: TenantId,
  partial: ConfiguracaoNegocioPartial,
): Promise<ConfiguracaoNegocioApi> {
  const queryKey = configuracaoNegocioApiQueryKey(tenantId);

  const run = async (): Promise<ConfiguracaoNegocioApi> => {
    const current = await fetchConfiguracaoNegocio();
    queryClient.setQueryData(queryKey, current);

    const updated = await updateConfiguracaoNegocio(
      buildConfiguracaoNegocioUpdateApi(current, partial),
    );
    queryClient.setQueryData(queryKey, updated);
    return updated;
  };

  const previous = updateChains.get(tenantId) ?? Promise.resolve();
  const next = previous.then(run, run);
  updateChains.set(tenantId, next);
  return next as Promise<ConfiguracaoNegocioApi>;
}
