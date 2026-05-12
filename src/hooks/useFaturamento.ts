import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { format, startOfMonth, endOfMonth, differenceInDays } from 'date-fns';

interface FaturamentoDiario {
  id: string;
  data: string;
  total: number;
  credito: number | null;
  debito: number | null;
  dinheiro: number | null;
  pix: number | null;
  created_at: string;
  updated_at: string;
}

export function useFaturamento(mesReferencia: Date = new Date()) {
  const queryClient = useQueryClient();
  
  const inicioMes = format(startOfMonth(mesReferencia), 'yyyy-MM-dd');
  const fimMes = format(endOfMonth(mesReferencia), 'yyyy-MM-dd');

  const { data: faturamentos = [], isLoading } = useQuery({
    queryKey: ['faturamento-diario', inicioMes, fimMes],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('faturamento_diario')
        .select('*')
        .gte('data', inicioMes)
        .lte('data', fimMes)
        .order('data', { ascending: true });
      
      if (error) throw error;
      return data as FaturamentoDiario[];
    },
  });

  const salvarMutation = useMutation({
    mutationFn: async (dados: {
      data: string;
      total: number;
      credito?: number;
      debito?: number;
      dinheiro?: number;
      pix?: number;
    }) => {
      // Upsert: inserir ou atualizar se já existir
      const { data, error } = await supabase
        .from('faturamento_diario')
        .upsert({
          data: dados.data,
          total: dados.total,
          credito: dados.credito ?? 0,
          debito: dados.debito ?? 0,
          dinheiro: dados.dinheiro ?? 0,
          pix: dados.pix ?? 0,
        }, { onConflict: 'user_id,data' })
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['faturamento-diario'] });
      queryClient.invalidateQueries({ queryKey: ['meses-com-dados'] });
      queryClient.invalidateQueries({ queryKey: ['relatorio-todos-meses'] });
      toast.success('Salvo com sucesso');
    },
    onError: (error) => {
      console.error('Erro ao salvar faturamento:', error);
      toast.error('Não foi possível salvar. Tente novamente.');
    },
  });

  const atualizarMutation = useMutation({
    mutationFn: async (dados: {
      id: string;
      data: string;
      total: number;
      credito?: number;
      debito?: number;
      dinheiro?: number;
      pix?: number;
    }) => {
      const { data, error } = await supabase
        .from('faturamento_diario')
        .update({
          data: dados.data,
          total: dados.total,
          credito: dados.credito ?? 0,
          debito: dados.debito ?? 0,
          dinheiro: dados.dinheiro ?? 0,
          pix: dados.pix ?? 0,
        })
        .eq('id', dados.id)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['faturamento-diario'] });
      queryClient.invalidateQueries({ queryKey: ['meses-com-dados'] });
      queryClient.invalidateQueries({ queryKey: ['relatorio-todos-meses'] });
      toast.success('Alterações atualizadas');
    },
    onError: (error) => {
      console.error('Erro ao atualizar faturamento:', error);
      toast.error('Não foi possível salvar. Tente novamente.');
    },
  });

  const removerMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('faturamento_diario')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['faturamento-diario'] });
      queryClient.invalidateQueries({ queryKey: ['meses-com-dados'] });
      queryClient.invalidateQueries({ queryKey: ['relatorio-todos-meses'] });
      toast.success('Item excluído com sucesso');
    },
    onError: (error) => {
      console.error('Erro ao remover faturamento:', error);
      toast.error('Não foi possível excluir. Tente novamente.');
    },
  });

  // Cálculos automáticos
  const totalMes = faturamentos.reduce((acc, f) => acc + Number(f.total), 0);
  const diasLancados = faturamentos.length;
  const mediaDiaria = diasLancados > 0 ? totalMes / diasLancados : 0;
  const projecaoMensal = mediaDiaria * 30;
  
  // Dias no mês atual
  const hoje = new Date();
  const diaAtual = hoje.getDate();
  const diasRestantes = differenceInDays(endOfMonth(hoje), hoje);

  return {
    faturamentos,
    isLoading,
    salvar: salvarMutation.mutate,
    atualizar: atualizarMutation.mutate,
    remover: removerMutation.mutate,
    totalMes,
    diasLancados,
    mediaDiaria,
    projecaoMensal,
    diaAtual,
    diasRestantes,
  };
}
