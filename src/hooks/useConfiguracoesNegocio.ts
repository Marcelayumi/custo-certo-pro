import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { apiQueryRetry } from '@/hooks/apiQueryRetry';
import { getApiErrorMessage } from '@/lib/api/apiError';
import { tipoLocalApiParaLegado } from '@/lib/api/custoMappers';
import {
  atualizarConfiguracaoNegocioSerializado,
  type ConfiguracaoNegocioPartial,
} from '@/lib/custos/atualizarConfiguracaoNegocio';
import { configuracaoNegocioApiQueryKey } from '@/lib/custos/queryKeys';
import { useTenantId } from '@/lib/auth/tenantScope';
import { dispatchConfigNegocioSavedEvent } from '@/lib/events/catalogEvents';
import { fetchConfiguracaoNegocio } from '@/services/api/configuracaoNegocioService';

export type ConfiguracaoNegocioUpdateInput = Partial<{
  custo_hora_trabalho: number;
  meta_faturamento_mensal: number;
  volume_mensal_estimado: number;
  tipo_local: string;
  salario_producao: number;
  pro_labore: number;
  dias_producao_mes: number;
  horas_producao_dia: number;
  dias_funcionamento_mes: number;
}>;

function inputParaPartial(dados: ConfiguracaoNegocioUpdateInput): ConfiguracaoNegocioPartial {
  const partial: ConfiguracaoNegocioPartial = {};
  if (dados.tipo_local !== undefined) partial.tipo_local = dados.tipo_local;
  if (dados.meta_faturamento_mensal !== undefined) {
    partial.meta_faturamento_mensal = dados.meta_faturamento_mensal;
  }
  if (dados.volume_mensal_estimado !== undefined) {
    partial.volumeVendasMensalEstimado = dados.volume_mensal_estimado;
  }
  if (dados.salario_producao !== undefined) partial.salario_producao = dados.salario_producao;
  if (dados.pro_labore !== undefined) partial.pro_labore = dados.pro_labore;
  if (dados.dias_producao_mes !== undefined) partial.dias_producao_mes = dados.dias_producao_mes;
  if (dados.horas_producao_dia !== undefined) partial.horas_producao_dia = dados.horas_producao_dia;
  if (dados.dias_funcionamento_mes !== undefined) {
    partial.dias_funcionamento_mes = dados.dias_funcionamento_mes;
  }
  return partial;
}

export function useConfiguracoesNegocio() {
  const queryClient = useQueryClient();
  const tenantId = useTenantId();
  const queryKey = configuracaoNegocioApiQueryKey(tenantId ?? '__no-tenant__');

  const { data: config, isLoading, error: configError, isError: configEmErro } = useQuery({
    queryKey,
    queryFn: fetchConfiguracaoNegocio,
    enabled: !!tenantId,
    retry: apiQueryRetry,
  });

  const atualizarMutation = useMutation({
    mutationFn: (dados: ConfiguracaoNegocioUpdateInput) => {
      if (!tenantId) {
        return Promise.reject(new Error('Sessão inválida. Faça login novamente.'));
      }
      return atualizarConfiguracaoNegocioSerializado(queryClient, tenantId, inputParaPartial(dados));
    },
    onSuccess: (_data, variables) => {
      if (
        variables.meta_faturamento_mensal !== undefined ||
        variables.dias_funcionamento_mes !== undefined
      ) {
        toast.success('Meta mensal salva com sucesso.');
        dispatchConfigNegocioSavedEvent();
      }
    },
    onError: (error) => {
      console.error('Erro ao atualizar configurações:', error);
      if (tenantId) {
        queryClient.invalidateQueries({ queryKey: configuracaoNegocioApiQueryKey(tenantId) });
      }
      toast.error(getApiErrorMessage(error) || 'Não foi possível salvar. Tente novamente.');
    },
  });

  const salarioProducao = Number(config?.salarioProducao || 0);
  const proLabore = Number(config?.proLabore || 0);
  const diasProducaoMes = Number(config?.diasProducaoMes || 22);
  const horasProducaoDia = Number(config?.horasProducaoDia || 8);
  const diasFuncionamentoMes = Number(config?.diasFuncionamentoMes || 26);

  const horasMensais = diasProducaoMes * horasProducaoDia;
  const custoHoraTrabalho =
    Number(config?.custoHoraTrabalho ?? 0) ||
    (horasMensais > 0 ? salarioProducao / horasMensais : 0);
  const custoMinutoTrabalho = custoHoraTrabalho / 60;

  const metaFaturamentoMensal = Number(config?.metaFaturamentoMensal || 0);
  const volumeMensalEstimado =
    config != null ? Number(config.volumeVendasMensalEstimado ?? 100) : 100;
  const isConfigLoaded = config != null;
  const tipoLocal = config ? tipoLocalApiParaLegado(config.tipoLocal) : 'casa';
  const trabalhaEmCasa = tipoLocal === 'casa';

  return {
    config: config
      ? {
          id: config.negocioId,
          custo_hora_trabalho: custoHoraTrabalho,
          meta_faturamento_mensal: metaFaturamentoMensal,
          volume_mensal_estimado: volumeMensalEstimado,
          tipo_local: tipoLocal,
          salario_producao: salarioProducao,
          pro_labore: proLabore,
          dias_producao_mes: diasProducaoMes,
          horas_producao_dia: horasProducaoDia,
          dias_funcionamento_mes: diasFuncionamentoMes,
          created_at: config.atualizadoEm,
          updated_at: config.atualizadoEm,
        }
      : undefined,
    isLoading,
    isConfigLoaded,
    configError: configEmErro ? getApiErrorMessage(configError) : null,
    atualizar: atualizarMutation.mutate,
    atualizarAsync: atualizarMutation.mutateAsync,
    isAtualizando: atualizarMutation.isPending,
    custoHoraTrabalho,
    custoMinutoTrabalho,
    metaFaturamentoMensal,
    volumeMensalEstimado,
    tipoLocal,
    trabalhaEmCasa,
    salarioProducao,
    proLabore,
    diasProducaoMes,
    horasProducaoDia,
    diasFuncionamentoMes,
    negocioNome: config?.negocioNome?.trim() ?? '',
  };
}
