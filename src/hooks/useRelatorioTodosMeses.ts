import { useQuery } from '@tanstack/react-query';
import { format, subMonths } from 'date-fns';
import { apiQueryRetry } from '@/hooks/apiQueryRetry';
import {
  demonstrativoApiParaRelatorioMensal,
  demonstrativoTemDados,
} from '@/lib/api/relatorioMappers';
import { fetchDemonstrativoMensal } from '@/services/api/relatorioService';
import type { RelatorioMensalItem } from '@/types/relatorio';

export type { RelatorioMensalItem };

const MESES_HISTORICO = 24;

export const RELATORIO_TODOS_MESES_QUERY_KEY = ['relatorio-todos-meses', 'api'] as const;

/**
 * Relatório agregado por mês via API Java.
 * Consulta os últimos 24 meses em paralelo (GET /relatorios/mensais/{mes}).
 */
export function useRelatorioTodosMeses() {
  const { data: relatorioPorMes = [], isLoading } = useQuery({
    queryKey: RELATORIO_TODOS_MESES_QUERY_KEY,
    queryFn: async () => {
      const hoje = new Date();
      const meses = Array.from({ length: MESES_HISTORICO }, (_, i) =>
        format(subMonths(hoje, i), 'yyyy-MM')
      );

      const demonstrativos = await Promise.all(
        meses.map((mes) => fetchDemonstrativoMensal(mes).catch(() => null))
      );

      return demonstrativos
        .filter((d): d is NonNullable<typeof d> => d !== null && demonstrativoTemDados(d))
        .map(demonstrativoApiParaRelatorioMensal)
        .sort((a, b) => b.mesKey.localeCompare(a.mesKey));
    },
    retry: apiQueryRetry,
  });

  return { relatorioPorMes, isLoading };
}
