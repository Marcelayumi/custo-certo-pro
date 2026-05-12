import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface ConfiguracaoNegocio {
  id: string;
  custo_hora_trabalho: number;
  meta_faturamento_mensal: number;
  volume_mensal_estimado: number;
  tipo_local: string;
  salario_producao: number;
  dias_producao_mes: number;
  horas_producao_dia: number;
  dias_funcionamento_mes: number;
  created_at: string;
  updated_at: string;
}

export function useConfiguracoesNegocio() {
  const queryClient = useQueryClient();

  const { data: config, isLoading } = useQuery({
    queryKey: ['configuracoes-negocio'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('configuracoes_negocio')
        .select('*')
        .limit(1)
        .maybeSingle();
      
      if (error) throw error;
      
      if (!data) {
        const { data: newData, error: insertError } = await supabase
          .from('configuracoes_negocio')
          .insert({
            custo_hora_trabalho: 0,
            meta_faturamento_mensal: 0,
            volume_mensal_estimado: 100,
            tipo_local: 'casa',
            salario_producao: 0,
            dias_producao_mes: 22,
            horas_producao_dia: 8,
            dias_funcionamento_mes: 26,
          })
          .select()
          .single();
        
        if (insertError) throw insertError;
        return newData as ConfiguracaoNegocio;
      }
      
      return data as ConfiguracaoNegocio;
    },
  });

  const atualizarMutation = useMutation({
    mutationFn: async (dados: Partial<Omit<ConfiguracaoNegocio, 'id' | 'created_at' | 'updated_at'>>) => {
      if (!config?.id) throw new Error('Configuração não encontrada');
      
      const { data, error } = await supabase
        .from('configuracoes_negocio')
        .update(dados)
        .eq('id', config.id)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['configuracoes-negocio'] });
    },
    onError: (error) => {
      console.error('Erro ao atualizar configurações:', error);
      toast.error('Não foi possível salvar. Tente novamente.');
    },
  });

  // Calcular custo hora automaticamente a partir do salário
  const salarioProducao = Number(config?.salario_producao || 0);
  const diasProducaoMes = Number(config?.dias_producao_mes || 22);
  const horasProducaoDia = Number(config?.horas_producao_dia || 8);
  const diasFuncionamentoMes = Number(config?.dias_funcionamento_mes || 26);
  
  const horasMensais = diasProducaoMes * horasProducaoDia;
  const custoHoraTrabalho = horasMensais > 0 ? salarioProducao / horasMensais : 0;
  const custoMinutoTrabalho = custoHoraTrabalho / 60;
  
  const metaFaturamentoMensal = Number(config?.meta_faturamento_mensal || 0);
  const volumeMensalEstimado = Number(config?.volume_mensal_estimado || 100);
  const tipoLocal = config?.tipo_local || 'casa';
  const trabalhaEmCasa = tipoLocal === 'casa';

  return {
    config,
    isLoading,
    atualizar: atualizarMutation.mutate,
    custoHoraTrabalho,
    custoMinutoTrabalho,
    metaFaturamentoMensal,
    volumeMensalEstimado,
    tipoLocal,
    trabalhaEmCasa,
    salarioProducao,
    diasProducaoMes,
    horasProducaoDia,
    diasFuncionamentoMes,
  };
}
