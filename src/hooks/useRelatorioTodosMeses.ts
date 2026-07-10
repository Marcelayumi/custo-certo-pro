import { useQuery } from '@tanstack/react-query';
import { format, subMonths } from 'date-fns';
import { apiQueryRetry } from '@/hooks/apiQueryRetry';
import {
  demonstrativoApiParaRelatorioMensal,
  demonstrativoTemDados,
} from '@/lib/api/relatorioMappers';
import { fetchDemonstrativoMensal } from '@/services/api/relatorioService';
import type { RelatorioMensalItem } from '@/types/relatorio';
import { relatorioTodosMesesQueryKey } from '@/lib/relatorios/queryKeys';
import { useTenantId } from '@/lib/auth/tenantScope';

export type { RelatorioMensalItem };

const MESES_HISTORICO = 24;

/**
 * Relatório agregado por mês via API Java.
 * Consulta os últimos 24 meses em paralelo (GET /relatorios/mensais/{mes}).
 */
export function useRelatorioTodosMeses() {
  const tenantId = useTenantId();
  const queryKey = relatorioTodosMesesQueryKey(tenantId ?? '__no-tenant__');

  const { data: relatorioPorMes = [], isLoading } = useQuery({
    queryKey,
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
    enabled: !!tenantId,
    retry: apiQueryRetry,
  });

  return { relatorioPorMes, isLoading };
}
