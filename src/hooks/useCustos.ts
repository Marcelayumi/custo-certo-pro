import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { apiQueryRetry } from '@/hooks/apiQueryRetry';
import { getApiErrorMessage } from '@/lib/api/apiError';
import {
  buildConfiguracaoNegocioUpdateApi,
  buildCustoFixoCreateApi,
  buildCustoFixoUpdateApi,
  buildDespesaVariavelCreateApi,
  buildDespesaVariavelUpdateApi,
  custoFixoApiParaLegado,
  despesaVariavelApiParaLegado,
  tipoLocalApiParaLegado,
  type CustoFixoLegado,
  type DespesaVariavelLegado,
} from '@/lib/api/custoMappers';
import {
  configuracaoNegocioApiQueryKey,
  custosFixosApiQueryKey,
  despesasVariaveisApiQueryKey,
} from '@/lib/custos/queryKeys';
import type { CategoriaDespesaVariavelLegado } from '@/lib/custos/categoriasDespesaVariavel';
import { mesesComDadosQueryKey } from '@/lib/faturamento/queryKeys';
import { relatorioTodosMesesQueryKey } from '@/lib/relatorios/queryKeys';
import { useTenantId } from '@/lib/auth/tenantScope';
import {
  capturarSnapshotAntesMutacao,
  registrarImpactoCustoFixoAtualizado,
} from '@/lib/precificacao/registrarImpactoMutacao';
import {
  createCustoFixo,
  deleteCustoFixo,
  fetchCustosFixos,
  updateCustoFixo,
} from '@/services/api/custoFixoService';
import {
  fetchConfiguracaoNegocio,
} from '@/services/api/configuracaoNegocioService';
import {
  atualizarConfiguracaoNegocioSerializado,
} from '@/lib/custos/atualizarConfiguracaoNegocio';
import {
  createDespesaVariavel,
  deleteDespesaVariavel,
  fetchDespesaVariavelById,
  fetchDespesasVariaveis,
  updateDespesaVariavel,
} from '@/services/api/despesaVariavelService';
import type { CustoFixoApi } from '@/types/custo';
import type { TipoCustoVariavel } from '@/types';
import type { Configuracao } from '@/types';

export function useCustosFixos() {
  const queryClient = useQueryClient();
  const tenantId = useTenantId();
  const queryKey = custosFixosApiQueryKey(tenantId ?? '__no-tenant__');

  const { data: custosFixos = [], isLoading } = useQuery({
    queryKey,
    queryFn: async () => {
      const list = await fetchCustosFixos();
      return list.map(custoFixoApiParaLegado);
    },
    enabled: !!tenantId,
    retry: apiQueryRetry,
  });

  const invalidate = () => {
    if (!tenantId) return;
    queryClient.invalidateQueries({ queryKey: custosFixosApiQueryKey(tenantId) });
    queryClient.invalidateQueries({ queryKey: relatorioTodosMesesQueryKey(tenantId) });
  };

  const atualizarMutation = useMutation({
    mutationFn: async (dados: Partial<CustoFixoLegado> & { id: string }) => {
      const currentList = queryClient.getQueryData<CustoFixoLegado[]>(queryKey) ?? [];
      const currentLegado = currentList.find((c) => c.id === dados.id);
      if (!currentLegado) {
        const fetched = await fetchCustosFixos();
        const api = fetched.find((c) => c.id === dados.id);
        if (!api) throw new Error('Custo fixo não encontrado');
        return updateCustoFixo(dados.id, buildCustoFixoUpdateApi(api, dados));
      }
      const apiCurrent: CustoFixoApi = {
        id: currentLegado.id,
        nome: currentLegado.nome,
        valorMensal: currentLegado.valor,
        ativo: currentLegado.ativo,
        compartilhado: currentLegado.compartilhado ?? false,
        percentualNegocio: currentLegado.percentual_negocio ?? 100,
        version: currentLegado.version ?? 0,
        criadoEm: currentLegado.created_at,
        atualizadoEm: currentLegado.updated_at,
      };
      return updateCustoFixo(dados.id, buildCustoFixoUpdateApi(apiCurrent, dados));
    },
    onMutate: async (dados) => {
      if (!tenantId) return undefined;
      const currentList = queryClient.getQueryData<CustoFixoLegado[]>(queryKey) ?? [];
      const anterior = currentList.find((c) => c.id === dados.id);
      if (!anterior) return undefined;
      return {
        anterior,
        snapshotsAntes: capturarSnapshotAntesMutacao(queryClient, tenantId),
      };
    },
    onSuccess: (_data, dados, context) => {
      if (tenantId && context?.anterior) {
        registrarImpactoCustoFixoAtualizado(
          tenantId,
          context.anterior,
          dados,
          context.snapshotsAntes,
        );
      }
      invalidate();
    },
    onError: (error) => {
      console.error('Erro ao atualizar custo fixo:', error);
      toast.error(getApiErrorMessage(error) || 'Não foi possível salvar. Tente novamente.');
    },
  });

  const adicionarMutation = useMutation({
    mutationFn: async (custo: {
      nome: string;
      valor?: number;
      compartilhado?: boolean;
      percentual_negocio?: number;
    }) => {
      return createCustoFixo(buildCustoFixoCreateApi(custo));
    },
    onSuccess: () => {
      invalidate();
      toast.success('Salvo com sucesso');
    },
    onError: (error) => {
      console.error('Erro ao adicionar custo fixo:', error);
      toast.error(getApiErrorMessage(error) || 'Não foi possível salvar. Tente novamente.');
    },
  });

  const removerMutation = useMutation({
    mutationFn: async (id: string) => {
      await deleteCustoFixo(id);
    },
    onSuccess: () => {
      invalidate();
      toast.success('Item excluído com sucesso');
    },
    onError: (error) => {
      console.error('Erro ao remover custo fixo:', error);
      toast.error(getApiErrorMessage(error) || 'Não foi possível excluir. Tente novamente.');
    },
  });

  const totalCustosFixos = custosFixos
    .filter((c) => c.ativo)
    .reduce((acc, c) => acc + Number(c.valor), 0);

  return {
    custosFixos,
    totalCustosFixos,
    isLoading,
    atualizar: atualizarMutation.mutate,
    adicionar: adicionarMutation.mutate,
    adicionarAsync: adicionarMutation.mutateAsync,
    remover: removerMutation.mutate,
  };
}

/** Despesas operacionais (compras) — API Java. Usado pela tela Custos. */
export function useDespesasVariaveis() {
  const queryClient = useQueryClient();
  const tenantId = useTenantId();
  const queryKey = despesasVariaveisApiQueryKey(tenantId ?? '__no-tenant__');

  const { data: custosVariaveis = [], isLoading } = useQuery({
    queryKey,
    queryFn: async () => {
      const list = await fetchDespesasVariaveis();
      return list.map(despesaVariavelApiParaLegado);
    },
    enabled: !!tenantId,
    retry: apiQueryRetry,
  });

  const invalidate = () => {
    if (!tenantId) return;
    queryClient.invalidateQueries({ queryKey: despesasVariaveisApiQueryKey(tenantId) });
    queryClient.invalidateQueries({ queryKey: mesesComDadosQueryKey(tenantId) });
    queryClient.invalidateQueries({ queryKey: relatorioTodosMesesQueryKey(tenantId) });
  };

  const atualizarMutation = useMutation({
    mutationFn: async (dados: Partial<DespesaVariavelLegado> & { id: string }) => {
      const current = await fetchDespesaVariavelById(dados.id);
      return updateDespesaVariavel(dados.id, buildDespesaVariavelUpdateApi(current, dados));
    },
    onSuccess: invalidate,
    onError: (error) => {
      console.error('Erro ao atualizar despesa variável:', error);
      toast.error(getApiErrorMessage(error) || 'Não foi possível salvar. Tente novamente.');
    },
  });

  const adicionarMutation = useMutation({
    mutationFn: async (custo: {
      nome: string;
      tipo?: TipoCustoVariavel;
      valor: number;
      forma_pagamento?: string;
      data_lancamento: string;
      categoria: CategoriaDespesaVariavelLegado;
    }) => {
      return createDespesaVariavel(buildDespesaVariavelCreateApi(custo));
    },
    onSuccess: () => {
      invalidate();
      toast.success('Salvo com sucesso');
    },
    onError: (error) => {
      console.error('Erro ao adicionar despesa variável:', error);
      toast.error(getApiErrorMessage(error) || 'Não foi possível salvar. Tente novamente.');
    },
  });

  const removerMutation = useMutation({
    mutationFn: async (id: string) => {
      await deleteDespesaVariavel(id);
    },
    onSuccess: () => {
      invalidate();
      toast.success('Item excluído com sucesso');
    },
    onError: (error) => {
      console.error('Erro ao remover despesa variável:', error);
      toast.error(getApiErrorMessage(error) || 'Não foi possível excluir. Tente novamente.');
    },
  });

  return {
    custosVariaveis,
    isLoading,
    atualizar: atualizarMutation.mutate,
    adicionar: adicionarMutation.mutate,
    adicionarAsync: adicionarMutation.mutateAsync,
    remover: removerMutation.mutate,
  };
}

export function useConfiguracoes() {
  const queryClient = useQueryClient();
  const tenantId = useTenantId();
  const queryKey = configuracaoNegocioApiQueryKey(tenantId ?? '__no-tenant__');

  const { data: configApi, isLoading } = useQuery({
    queryKey,
    queryFn: fetchConfiguracaoNegocio,
    enabled: !!tenantId,
    retry: apiQueryRetry,
  });

  const atualizarMutation = useMutation({
    mutationFn: async ({ chave, valor }: { chave: string; valor: string }) => {
      if (!tenantId) {
        throw new Error('Sessão inválida. Faça login novamente.');
      }
      const partial: Parameters<typeof buildConfiguracaoNegocioUpdateApi>[1] = {};
      if (chave === 'vendas_mensais') {
        partial.vendas_mensais = parseInt(valor, 10) || 0;
      } else if (chave === 'fator_popular') {
        partial.fator_popular = parseFloat(valor);
      } else if (chave === 'fator_medio') {
        partial.fator_medio = parseFloat(valor);
      } else if (chave === 'fator_premium') {
        partial.fator_premium = parseFloat(valor);
      }
      return atualizarConfiguracaoNegocioSerializado(queryClient, tenantId, partial);
    },
    onSuccess: (data) => {
      if (tenantId) {
        queryClient.setQueryData(configuracaoNegocioApiQueryKey(tenantId), data);
      }
    },
    onError: (error) => {
      console.error('Erro ao atualizar configuração:', error);
      if (tenantId) {
        queryClient.invalidateQueries({ queryKey: configuracaoNegocioApiQueryKey(tenantId) });
      }
      toast.error(getApiErrorMessage(error) || 'Não foi possível salvar. Tente novamente.');
    },
  });

  const getConfig = (chave: string, padrao: string = '0') => {
    if (!configApi) return padrao;
    switch (chave) {
      case 'vendas_mensais':
        return String(configApi.volumeVendasMensalEstimado ?? padrao);
      case 'fator_popular':
        return String(configApi.fatorPopular ?? padrao);
      case 'fator_medio':
        return String(configApi.fatorMedio ?? padrao);
      case 'fator_premium':
        return String(configApi.fatorPremium ?? padrao);
      default:
        return padrao;
    }
  };

  const getConfigNumber = (chave: string, padrao: number = 0) => {
    if (!configApi) return padrao;
    if (chave === 'vendas_mensais' && configApi.volumeVendasMensalEstimado != null) {
      return Number(configApi.volumeVendasMensalEstimado);
    }
    return parseFloat(getConfig(chave, padrao.toString())) || padrao;
  };

  const configuracoes: Configuracao[] = configApi
    ? [
        { id: 'vendas_mensais', chave: 'vendas_mensais', valor: getConfig('vendas_mensais'), created_at: '', updated_at: configApi.atualizadoEm },
        { id: 'fator_popular', chave: 'fator_popular', valor: getConfig('fator_popular'), created_at: '', updated_at: configApi.atualizadoEm },
        { id: 'fator_medio', chave: 'fator_medio', valor: getConfig('fator_medio'), created_at: '', updated_at: configApi.atualizadoEm },
        { id: 'fator_premium', chave: 'fator_premium', valor: getConfig('fator_premium'), created_at: '', updated_at: configApi.atualizadoEm },
      ]
    : [];

  return {
    configuracoes,
    isLoading,
    atualizar: atualizarMutation.mutate,
    getConfig,
    getConfigNumber,
    vendasMensais: getConfigNumber('vendas_mensais', 100),
    fatorPopular: getConfigNumber('fator_popular', 2.25),
    fatorMedio: getConfigNumber('fator_medio', 3.0),
    fatorPremium: getConfigNumber('fator_premium', 4.0),
  };
}
