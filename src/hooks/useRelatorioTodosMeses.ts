import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { startOfMonth, format } from 'date-fns';

export interface RelatorioMensalItem {
  mes: Date;
  mesKey: string;
  faturamento: number;
  custosFixos: number;
  custosVariaveis: number;
  resultado: number;
  margem: number;
  diasLancados: number;
  totalCredito: number;
  totalDebito: number;
  totalPix: number;
  totalDinheiro: number;
  porPagamento: { credito: number; debito: number; pix: number; dinheiro: number };
}

function mesKeyFromDateStr(dateStr: string): string {
  const s = dateStr.split('T')[0] || dateStr;
  const [y, m] = s.split('-').map(Number);
  if (!y || !m) return '';
  return `${y}-${String(m).padStart(2, '0')}`;
}

/**
 * Retorna um relatório agregado por mês para cada mês que possui dados
 * (faturamento diário ou custos variáveis). Custos fixos são aplicados ao total ativo
 * e repetidos por mês; faturamento e custos variáveis são filtrados por competência.
 */
export function useRelatorioTodosMeses() {
  const { data: relatorioPorMes = [], isLoading } = useQuery({
    queryKey: ['relatorio-todos-meses'],
    queryFn: async () => {
      const [fatRes, varRes, fixoRes] = await Promise.all([
        supabase.from('faturamento_diario').select('data, total, credito, debito, pix, dinheiro').order('data', { ascending: true }),
        supabase.from('custos_variaveis').select('data_lancamento, valor, forma_pagamento').order('data_lancamento', { ascending: true }),
        supabase.from('custos_fixos').select('valor, ativo'),
      ]);

      if (fatRes.error) throw fatRes.error;
      if (varRes.error) throw varRes.error;
      if (fixoRes.error) throw fixoRes.error;

      const faturamentos = (fatRes.data || []) as { data: string; total: number; credito: number | null; debito: number | null; pix: number | null; dinheiro: number | null }[];
      const custosVar = (varRes.data || []) as { data_lancamento: string; valor: number; forma_pagamento: string }[];
      const custosFixos = (fixoRes.data || []) as { valor: number; ativo: boolean }[];

      const totalCustosFixos = custosFixos.filter(c => c.ativo).reduce((acc, c) => acc + Number(c.valor), 0);

      const mesesSet = new Set<string>();
      faturamentos.forEach(f => {
        const k = mesKeyFromDateStr(f.data);
        if (k) mesesSet.add(k);
      });
      custosVar.forEach(c => {
        if (c.data_lancamento) {
          const k = mesKeyFromDateStr(c.data_lancamento);
          if (k) mesesSet.add(k);
        }
      });

      const mesesOrdenados = Array.from(mesesSet).sort().reverse();

      const resultado: RelatorioMensalItem[] = mesesOrdenados.map(mesKey => {
        const [ano, mesNum] = mesKey.split('-').map(Number);
        const mesDate = startOfMonth(new Date(ano, mesNum - 1, 1));

        const fatDoMes = faturamentos.filter(f => mesKeyFromDateStr(f.data) === mesKey);
        const faturamento = fatDoMes.reduce((acc, f) => acc + Number(f.total), 0);
        const diasLancados = fatDoMes.length;
        const totalCredito = fatDoMes.reduce((acc, f) => acc + Number(f.credito || 0), 0);
        const totalDebito = fatDoMes.reduce((acc, f) => acc + Number(f.debito || 0), 0);
        const totalPix = fatDoMes.reduce((acc, f) => acc + Number(f.pix || 0), 0);
        const totalDinheiro = fatDoMes.reduce((acc, f) => acc + Number(f.dinheiro || 0), 0);

        const custosVarDoMes = custosVar.filter(c => c.data_lancamento && mesKeyFromDateStr(c.data_lancamento) === mesKey);
        const custosVariaveis = custosVarDoMes.reduce((acc, c) => acc + Number(c.valor), 0);
        const porPagamento = {
          credito: custosVarDoMes.filter(c => c.forma_pagamento === 'credito').reduce((acc, c) => acc + Number(c.valor), 0),
          debito: custosVarDoMes.filter(c => c.forma_pagamento === 'debito').reduce((acc, c) => acc + Number(c.valor), 0),
          pix: custosVarDoMes.filter(c => c.forma_pagamento === 'pix').reduce((acc, c) => acc + Number(c.valor), 0),
          dinheiro: custosVarDoMes.filter(c => c.forma_pagamento === 'dinheiro').reduce((acc, c) => acc + Number(c.valor), 0),
        };

        const resultadoVal = faturamento - totalCustosFixos - custosVariaveis;
        const margem = faturamento > 0 ? (resultadoVal / faturamento) * 100 : 0;

        return {
          mes: mesDate,
          mesKey,
          faturamento,
          custosFixos: totalCustosFixos,
          custosVariaveis,
          resultado: resultadoVal,
          margem,
          diasLancados,
          totalCredito,
          totalDebito,
          totalPix,
          totalDinheiro,
          porPagamento,
        };
      });

      return resultado;
    },
  });

  return { relatorioPorMes, isLoading };
}
