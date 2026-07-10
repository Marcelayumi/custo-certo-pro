import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { format, differenceInDays, endOfMonth } from 'date-fns';
import {
  calcularMediaEProjecao,
  referenciaCalculoParaMes,
} from '@/lib/faturamento/projecaoFaturamento';
import { apiQueryRetry } from '@/hooks/apiQueryRetry';
import { getApiErrorMessage } from '@/lib/api/apiError';
import {
  buildFaturamentoUpsertApi,
  faturamentoApiParaLegado,
  type FaturamentoDiarioLegado,
} from '@/lib/api/faturamentoMappers';
import { faturamentoMesQueryKey, mesesComDadosQueryKey } from '@/lib/faturamento/queryKeys';
import { relatorioTodosMesesQueryKey } from '@/lib/relatorios/queryKeys';
import { useTenantId } from '@/lib/auth/tenantScope';
import {
  deleteFaturamentoDia,
  fetchFaturamentoMes,
  upsertFaturamentoDia,
} from '@/services/api/faturamentoService';
import type { FaturamentoMesApi } from '@/types/faturamento';

type FaturamentoInput = {
  data: string;
  total: number;
  credito?: number;
  debito?: number;
  dinheiro?: number;
  pix?: number;
};

export function useFaturamento(mesReferencia: Date = new Date(), diasFuncionamentoMes = 26) {
  const queryClient = useQueryClient();
  const tenantId = useTenantId();
  const mes = format(mesReferencia, 'yyyy-MM');
  const queryKey = faturamentoMesQueryKey(tenantId ?? '__no-tenant__', mes);

  const { data: mesApiRaw, isLoading, isFetching, isPending } = useQuery({
    queryKey,
    queryFn: ({ queryKey: qk }) => fetchFaturamentoMes(qk[3] as string),
    enabled: !!tenantId,
    retry: apiQueryRetry,
  });

  const mesApi = mesApiRaw?.mes === mes ? mesApiRaw : undefined;
  const mesSincronizado = !!mesApi;

  const faturamentos: FaturamentoDiarioLegado[] = (mesApi?.dias ?? []).map(faturamentoApiParaLegado);

  const getFaturamentosCache = (): FaturamentoDiarioLegado[] => {
    if (!tenantId) return [];
    const cached = queryClient.getQueryData<FaturamentoMesApi>(
      faturamentoMesQueryKey(tenantId, mes),
    );
    if (!cached || cached.mes !== mes) return [];
    return (cached.dias ?? []).map(faturamentoApiParaLegado);
  };

  const invalidate = () => {
    if (!tenantId) return;
    queryClient.invalidateQueries({ queryKey: faturamentoMesQueryKey(tenantId, mes) });
    queryClient.invalidateQueries({ queryKey: mesesComDadosQueryKey(tenantId) });
    queryClient.invalidateQueries({ queryKey: relatorioTodosMesesQueryKey(tenantId) });
  };

  const salvarMutation = useMutation({
    mutationFn: async (dados: FaturamentoInput) => {
      return upsertFaturamentoDia(dados.data, buildFaturamentoUpsertApi(dados));
    },
    onSuccess: () => {
      invalidate();
      toast.success('Salvo com sucesso');
    },
    onError: (error) => {
      console.error('Erro ao salvar faturamento:', error);
      toast.error(getApiErrorMessage(error) || 'Não foi possível salvar. Tente novamente.');
    },
  });

  const atualizarMutation = useMutation({
    mutationFn: async (dados: FaturamentoInput & { id: string }) => {
      const lista = getFaturamentosCache();
      const atual = lista.find((f) => f.id === dados.id);
      const dataOriginal = atual?.data ?? dados.data;

      if (dataOriginal !== dados.data) {
        await deleteFaturamentoDia(dataOriginal);
      }

      return upsertFaturamentoDia(
        dados.data,
        buildFaturamentoUpsertApi({
          ...dados,
          version: dataOriginal === dados.data ? atual?.version : undefined,
        })
      );
    },
    onSuccess: () => {
      invalidate();
      toast.success('Alterações atualizadas');
    },
    onError: (error) => {
      console.error('Erro ao atualizar faturamento:', error);
      toast.error(getApiErrorMessage(error) || 'Não foi possível salvar. Tente novamente.');
    },
  });

  const removerMutation = useMutation({
    mutationFn: async (dataOuId: string) => {
      const lista = getFaturamentosCache();
      const porId = lista.find((f) => f.id === dataOuId);
      const data = porId?.data ?? dataOuId;
      await deleteFaturamentoDia(data);
    },
    onSuccess: () => {
      invalidate();
      toast.success('Item excluído com sucesso');
    },
    onError: (error) => {
      console.error('Erro ao remover faturamento:', error);
      toast.error(getApiErrorMessage(error) || 'Não foi possível excluir. Tente novamente.');
    },
  });

  const totalMes = mesSincronizado ? Number(mesApi!.totalMensal) : 0;
  const diasLancados = mesSincronizado ? faturamentos.length : 0;
  const referenciaCalculo = referenciaCalculoParaMes(mesReferencia);
  const {
    mediaDiaria,
    projecaoMensal,
    diasUteisDecorridos,
    diasUteisRestantes,
  } = calcularMediaEProjecao(totalMes, mesReferencia, diasFuncionamentoMes, referenciaCalculo);

  const hoje = new Date();
  const diaAtual = hoje.getDate();
  const diasRestantes = differenceInDays(endOfMonth(hoje), hoje);

  const carregandoMes = isFetching || (isPending && !mesSincronizado);

  return {
    faturamentos,
    isLoading,
    isFetching,
    carregandoMes,
    mesSincronizado,
    mesConsultado: mes,
    salvar: salvarMutation.mutate,
    atualizar: atualizarMutation.mutate,
    remover: removerMutation.mutate,
    totalMes,
    diasLancados,
    mediaDiaria,
    projecaoMensal,
    diasUteisDecorridos,
    diasUteisRestantes,
    diaAtual,
    diasRestantes,
    totaisPorPagamento: mesApi
      ? {
          credito: Number(mesApi.totalCredito),
          debito: Number(mesApi.totalDebito),
          pix: Number(mesApi.totalPix),
          dinheiro: Number(mesApi.totalDinheiro),
        }
      : undefined,
  };
}
