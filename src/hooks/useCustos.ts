import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { CustoFixo, CustoVariavel, Configuracao, TipoCustoVariavel } from '@/types';
import { toast } from 'sonner';

export function useCustosFixos() {
  const queryClient = useQueryClient();

  const { data: custosFixos = [], isLoading } = useQuery({
    queryKey: ['custos-fixos'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('custos_fixos')
        .select('*')
        .order('nome');
      
      if (error) throw error;
      return data as CustoFixo[];
    },
  });

  const atualizarMutation = useMutation({
    mutationFn: async ({ id, ...dados }: Partial<CustoFixo> & { id: string }) => {
      const { data, error } = await supabase
        .from('custos_fixos')
        .update(dados)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['custos-fixos'] });
      queryClient.invalidateQueries({ queryKey: ['relatorio-todos-meses'] });
    },
    onError: (error) => {
      console.error('Erro ao atualizar custo fixo:', error);
      toast.error('Não foi possível salvar. Tente novamente.');
    },
  });

  const adicionarMutation = useMutation({
    mutationFn: async (custo: { nome: string; valor: number }) => {
      const { data, error } = await supabase
        .from('custos_fixos')
        .insert(custo)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['custos-fixos'] });
      queryClient.invalidateQueries({ queryKey: ['relatorio-todos-meses'] });
      toast.success('Salvo com sucesso');
    },
    onError: (error) => {
      console.error('Erro ao adicionar custo fixo:', error);
      toast.error('Não foi possível salvar. Tente novamente.');
    },
  });

  const removerMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('custos_fixos')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['custos-fixos'] });
      queryClient.invalidateQueries({ queryKey: ['relatorio-todos-meses'] });
      toast.success('Item excluído com sucesso');
    },
    onError: (error) => {
      console.error('Erro ao remover custo fixo:', error);
      toast.error('Não foi possível excluir. Tente novamente.');
    },
  });

  const totalCustosFixos = custosFixos
    .filter(c => c.ativo)
    .reduce((acc, c) => acc + Number(c.valor), 0);

  return {
    custosFixos,
    totalCustosFixos,
    isLoading,
    atualizar: atualizarMutation.mutate,
    adicionar: adicionarMutation.mutate,
    remover: removerMutation.mutate,
  };
}

export function useCustosVariaveis() {
  const queryClient = useQueryClient();

  const { data: custosVariaveis = [], isLoading } = useQuery({
    queryKey: ['custos-variaveis'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('custos_variaveis')
        .select('*')
        .order('nome');
      
      if (error) throw error;
      return data as CustoVariavel[];
    },
  });

  const atualizarMutation = useMutation({
    mutationFn: async ({ id, ...dados }: Partial<CustoVariavel> & { id: string }) => {
      const { data, error } = await supabase
        .from('custos_variaveis')
        .update(dados)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['custos-variaveis'] });
      queryClient.invalidateQueries({ queryKey: ['meses-com-dados'] });
      queryClient.invalidateQueries({ queryKey: ['relatorio-todos-meses'] });
    },
    onError: (error) => {
      console.error('Erro ao atualizar custo variável:', error);
      toast.error('Não foi possível salvar. Tente novamente.');
    },
  });

  const adicionarMutation = useMutation({
    mutationFn: async (custo: { nome: string; tipo: TipoCustoVariavel; valor: number }) => {
      const { data, error } = await supabase
        .from('custos_variaveis')
        .insert(custo)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['custos-variaveis'] });
      queryClient.invalidateQueries({ queryKey: ['meses-com-dados'] });
      queryClient.invalidateQueries({ queryKey: ['relatorio-todos-meses'] });
      toast.success('Salvo com sucesso');
    },
    onError: (error) => {
      console.error('Erro ao adicionar custo variável:', error);
      toast.error('Não foi possível salvar. Tente novamente.');
    },
  });

  const removerMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('custos_variaveis')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['custos-variaveis'] });
      queryClient.invalidateQueries({ queryKey: ['meses-com-dados'] });
      queryClient.invalidateQueries({ queryKey: ['relatorio-todos-meses'] });
      toast.success('Item excluído com sucesso');
    },
    onError: (error) => {
      console.error('Erro ao remover custo variável:', error);
      toast.error('Não foi possível excluir. Tente novamente.');
    },
  });

  return {
    custosVariaveis,
    isLoading,
    atualizar: atualizarMutation.mutate,
    adicionar: adicionarMutation.mutate,
    remover: removerMutation.mutate,
  };
}

export function useConfiguracoes() {
  const queryClient = useQueryClient();

  const { data: configuracoes = [], isLoading } = useQuery({
    queryKey: ['configuracoes'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('configuracoes')
        .select('*');
      
      if (error) throw error;
      return data as Configuracao[];
    },
  });

  const atualizarMutation = useMutation({
    mutationFn: async ({ chave, valor }: { chave: string; valor: string }) => {
      const { data, error } = await supabase
        .from('configuracoes')
        .upsert(
          { chave, valor },
          { onConflict: 'user_id,chave' }
        )
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['configuracoes'] });
    },
    onError: (error) => {
      console.error('Erro ao atualizar configuração:', error);
      toast.error('Não foi possível salvar. Tente novamente.');
    },
  });

  const getConfig = (chave: string, padrao: string = '0') => {
    const config = configuracoes.find(c => c.chave === chave);
    return config?.valor ?? padrao;
  };

  const getConfigNumber = (chave: string, padrao: number = 0) => {
    return parseFloat(getConfig(chave, padrao.toString())) || padrao;
  };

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
