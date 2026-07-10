import type { QueryClient } from '@tanstack/react-query';
import { buildConfiguracaoNegocioUpdateApi } from '@/lib/api/custoMappers';
import {
  fetchConfiguracaoNegocio,
  updateConfiguracaoNegocio,
} from '@/services/api/configuracaoNegocioService';
import type { ConfiguracaoNegocioApi } from '@/types/custo';
import { CONFIGURACAO_NEGOCIO_API_QUERY_KEY } from '@/lib/custos/queryKeys';

export type ConfiguracaoNegocioPartial = Parameters<
  typeof buildConfiguracaoNegocioUpdateApi
>[1];

/** Evita CONFLITO_VERSAO quando há saves simultâneos (tipo local + volume, etc.). */
let updateChain: Promise<ConfiguracaoNegocioApi | void> = Promise.resolve();

/**
 * Busca a configuração mais recente, aplica o partial e atualiza o cache com a resposta (nova version).
 */
export function atualizarConfiguracaoNegocioSerializado(
  queryClient: QueryClient,
  partial: ConfiguracaoNegocioPartial,
): Promise<ConfiguracaoNegocioApi> {
  const run = async (): Promise<ConfiguracaoNegocioApi> => {
    const current = await fetchConfiguracaoNegocio();
    queryClient.setQueryData(CONFIGURACAO_NEGOCIO_API_QUERY_KEY, current);

    const updated = await updateConfiguracaoNegocio(
      buildConfiguracaoNegocioUpdateApi(current, partial),
    );
    queryClient.setQueryData(CONFIGURACAO_NEGOCIO_API_QUERY_KEY, updated);
    return updated;
  };

  updateChain = updateChain.then(run, run);
  return updateChain as Promise<ConfiguracaoNegocioApi>;
}
