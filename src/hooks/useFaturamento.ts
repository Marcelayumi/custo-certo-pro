import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { format, startOfMonth, endOfMonth, parseISO, differenceInDays, addDays } from 'date-fns';

interface FaturamentoDiario {
  id: string;
  data: string;
  total: number;
  credito: number | null;
  debito: number | null;
  dinheiro: number | null;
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
        }, { onConflict: 'data' })
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['faturamento-diario'] });
      toast.success('Faturamento salvo!');
    },
    onError: (error) => {
      console.error('Erro ao salvar faturamento:', error);
      toast.error('Erro ao salvar faturamento');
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
      toast.success('Faturamento removido!');
    },
    onError: (error) => {
      console.error('Erro ao remover faturamento:', error);
      toast.error('Erro ao remover faturamento');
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
    remover: removerMutation.mutate,
    totalMes,
    diasLancados,
    mediaDiaria,
    projecaoMensal,
    diaAtual,
    diasRestantes,
  };
}
