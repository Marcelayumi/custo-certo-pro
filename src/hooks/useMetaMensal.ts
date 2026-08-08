import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { apiQueryRetry } from '@/hooks/apiQueryRetry';
import { getApiErrorMessage } from '@/lib/api/apiError';
import { useTenantId } from '@/lib/auth/tenantScope';
import { configuracaoNegocioApiQueryKey } from '@/lib/custos/queryKeys';
import { metaMensalQueryKey } from '@/lib/faturamento/queryKeys';
import {
  fetchMetaMensal,
  upsertMetaMensal,
  type MetaMensalUpsertApi,
} from '@/services/api/metaMensalService';

export function useMetaMensal(mesReferencia: Date) {
  const queryClient = useQueryClient();
  const tenantId = useTenantId();
  const mes = format(mesReferencia, 'yyyy-MM');
  const queryKey = metaMensalQueryKey(tenantId ?? '__no-tenant__', mes);

  const { data, isLoading, isError, error } = useQuery({
    queryKey,
    queryFn: ({ signal }) => fetchMetaMensal(mes, { signal }),
    enabled: !!tenantId,
    retry: apiQueryRetry,
  });

  const salvarMutation = useMutation({
    mutationFn: (body: MetaMensalUpsertApi) => upsertMetaMensal(mes, body),
    onSuccess: (salvo) => {
      queryClient.setQueryData(queryKey, salvo);
      if (tenantId) {
        queryClient.invalidateQueries({ queryKey: metaMensalQueryKey(tenantId, mes) });
        // Espelho no mês corrente atualiza config global (onboarding/dashboard).
        queryClient.invalidateQueries({
          queryKey: configuracaoNegocioApiQueryKey(tenantId),
        });
      }
      toast.success('Meta do mês salva com sucesso.');
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err) || 'Não foi possível salvar a meta. Tente novamente.');
    },
  });

  const valorMeta = Number(data?.valorMeta ?? 0);
  const diasFuncionamento = Number(data?.diasFuncionamento ?? 26);
  const definida = Boolean(data?.definida) || valorMeta > 0;

  return {
    mes,
    isLoading,
    isError,
    errorMessage: isError ? getApiErrorMessage(error) : null,
    valorMeta,
    diasFuncionamento,
    definida,
    version: data?.version ?? null,
    salvar: salvarMutation.mutate,
    salvarAsync: salvarMutation.mutateAsync,
    isSalvando: salvarMutation.isPending,
  };
}
