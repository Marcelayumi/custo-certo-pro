import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { format, startOfMonth, endOfMonth } from 'date-fns';

export function useCustosVariaveisMes(mesReferencia: Date = new Date()) {
  const inicioMes = format(startOfMonth(mesReferencia), 'yyyy-MM-dd');
  const fimMes = format(endOfMonth(mesReferencia), 'yyyy-MM-dd');

  const { data: custosVariaveisMes = [], isLoading } = useQuery({
    queryKey: ['custos-variaveis-mes', inicioMes, fimMes],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('custos_variaveis')
        .select('*')
        .gte('data_lancamento', inicioMes)
        .lte('data_lancamento', fimMes)
        .order('data_lancamento', { ascending: true });
      
      if (error) throw error;
      return data;
    },
  });

  const totalCustosVariaveisMes = custosVariaveisMes.reduce((acc, c) => acc + Number(c.valor), 0);

  const porPagamento = {
    credito: custosVariaveisMes.filter(c => c.forma_pagamento === 'credito').reduce((acc, c) => acc + Number(c.valor), 0),
    debito: custosVariaveisMes.filter(c => c.forma_pagamento === 'debito').reduce((acc, c) => acc + Number(c.valor), 0),
    pix: custosVariaveisMes.filter(c => c.forma_pagamento === 'pix').reduce((acc, c) => acc + Number(c.valor), 0),
    dinheiro: custosVariaveisMes.filter(c => c.forma_pagamento === 'dinheiro').reduce((acc, c) => acc + Number(c.valor), 0),
  };

  return {
    custosVariaveisMes,
    totalCustosVariaveisMes,
    porPagamento,
    isLoading,
  };
}
