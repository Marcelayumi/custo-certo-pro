import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { startOfMonth } from 'date-fns';

/**
 * Retorna a lista de meses que possuem pelo menos um lançamento
 * (faturamento diário ou custo variável), ordenados do mais recente ao mais antigo.
 * Usado para montar o seletor de meses na seção Relatórios.
 */
export function useMesesComDados() {
  const { data: meses = [], isLoading } = useQuery({
    queryKey: ['meses-com-dados'],
    queryFn: async () => {
      const [fatRes, varRes] = await Promise.all([
        supabase.from('faturamento_diario').select('data').not('data', 'is', null),
        supabase.from('custos_variaveis').select('data_lancamento').not('data_lancamento', 'is', null),
      ]);

      if (fatRes.error) throw fatRes.error;
      if (varRes.error) throw varRes.error;

      const mesesSet = new Set<string>();

      (fatRes.data || []).forEach((r: { data: string }) => {
        if (r.data) {
          const parts = r.data.split('T')[0].split('-').map(Number);
          const [y, m] = parts;
          if (y && m) mesesSet.add(`${y}-${String(m).padStart(2, '0')}`);
        }
      });

      (varRes.data || []).forEach((r: { data_lancamento: string }) => {
        if (r.data_lancamento) {
          const parts = r.data_lancamento.split('T')[0].split('-').map(Number);
          const [y, m] = parts;
          if (y && m) mesesSet.add(`${y}-${String(m).padStart(2, '0')}`);
        }
      });

      const mesesOrdenados = Array.from(mesesSet).sort().reverse();
      return mesesOrdenados.map(ym => {
        const [y, m] = ym.split('-').map(Number);
        return startOfMonth(new Date(y, m - 1, 1));
      });
    },
  });

  return { meses, isLoading };
}
