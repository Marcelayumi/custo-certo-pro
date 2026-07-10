import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { apiQueryRetry } from '@/hooks/apiQueryRetry';
import { despesaVariavelApiParaLegado } from '@/lib/api/custoMappers';
import { despesasVariaveisMesQueryKey } from '@/lib/custos/queryKeys';
import { fetchDespesasVariaveisPorMes } from '@/services/api/despesaVariavelService';
import { useTenantId } from '@/lib/auth/tenantScope';

function filtrarPorMes<T extends { data_lancamento?: string }>(lista: T[], mes: string): T[] {
  return lista.filter((item) => {
    if (!item.data_lancamento) return true;
    return item.data_lancamento.startsWith(mes);
  });
}

export function useCustosVariaveisMes(mesReferencia: Date = new Date()) {
  const tenantId = useTenantId();
  const mes = format(mesReferencia, 'yyyy-MM');
  const queryKey = despesasVariaveisMesQueryKey(tenantId ?? '__no-tenant__', mes);

  const { data: raw = [], isLoading, isFetching, isPending } = useQuery({
    queryKey,
    queryFn: async () => {
      const list = await fetchDespesasVariaveisPorMes(mes);
      return list.map(despesaVariavelApiParaLegado);
    },
    enabled: !!tenantId,
    retry: apiQueryRetry,
  });

  const mesSincronizado = !isFetching && !isPending;
  const custosVariaveisMes = useMemo(
    () => (mesSincronizado ? filtrarPorMes(raw, mes) : []),
    [raw, mes, mesSincronizado],
  );

  const totalCustosVariaveisMes = custosVariaveisMes.reduce((acc, c) => acc + Number(c.valor), 0);

  const porPagamento = {
    credito: custosVariaveisMes
      .filter((c) => c.forma_pagamento === 'credito')
      .reduce((acc, c) => acc + Number(c.valor), 0),
    debito: custosVariaveisMes
      .filter((c) => c.forma_pagamento === 'debito')
      .reduce((acc, c) => acc + Number(c.valor), 0),
    pix: custosVariaveisMes
      .filter((c) => c.forma_pagamento === 'pix')
      .reduce((acc, c) => acc + Number(c.valor), 0),
    dinheiro: custosVariaveisMes
      .filter((c) => !c.forma_pagamento || c.forma_pagamento === 'dinheiro')
      .reduce((acc, c) => acc + Number(c.valor), 0),
  };

  const carregandoMes = isFetching || (isPending && !mesSincronizado);

  return {
    custosVariaveisMes,
    totalCustosVariaveisMes,
    porPagamento,
    isLoading,
    carregandoMes,
    mesSincronizado,
    mesConsultado: mes,
  };
}
