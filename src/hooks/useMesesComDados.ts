import { useQuery } from '@tanstack/react-query';
import { format, startOfMonth, subMonths } from 'date-fns';
import { apiQueryRetry } from '@/hooks/apiQueryRetry';
import { fetchDespesasVariaveis } from '@/services/api/despesaVariavelService';
import { fetchFaturamentoMes } from '@/services/api/faturamentoService';
import { mesesComDadosQueryKey } from '@/lib/faturamento/queryKeys';
import { useTenantId } from '@/lib/auth/tenantScope';

/**
 * Retorna meses com pelo menos um lançamento (faturamento ou despesa variável).
 * Usado pelo seletor de meses em Relatórios.
 */
export function useMesesComDados() {
  const tenantId = useTenantId();
  const queryKey = mesesComDadosQueryKey(tenantId ?? '__no-tenant__');

  const { data: meses = [], isLoading } = useQuery({
    queryKey,
    queryFn: async () => {
      const mesesSet = new Set<string>();
      const hoje = new Date();

      const mesesParaConsultar = Array.from({ length: 24 }, (_, i) =>
        format(subMonths(hoje, i), 'yyyy-MM')
      );

      const [faturamentosPorMes, despesas] = await Promise.all([
        Promise.all(mesesParaConsultar.map((mes) => fetchFaturamentoMes(mes).catch(() => null))),
        fetchDespesasVariaveis().catch(() => []),
      ]);

      faturamentosPorMes.forEach((res) => {
        if (res && res.dias.length > 0) {
          mesesSet.add(res.mes);
        }
      });

      despesas.forEach((d) => {
        if (d.dataCompetencia) {
          const parts = d.dataCompetencia.split('-');
          if (parts.length >= 2) {
            mesesSet.add(`${parts[0]}-${parts[1]}`);
          }
        }
      });

      return Array.from(mesesSet)
        .sort()
        .reverse()
        .map((ym) => {
          const [y, m] = ym.split('-').map(Number);
          return startOfMonth(new Date(y, m - 1, 1));
        });
    },
    enabled: !!tenantId,
    retry: apiQueryRetry,
  });

  return { meses, isLoading };
}
