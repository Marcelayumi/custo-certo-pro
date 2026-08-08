import { useMemo } from 'react';
import { productHealthService } from '@/lib/productHealth';
import type { DashboardHealthView, ProductHealthReport } from '@/lib/productHealth';
import type { ProdutoListItem } from '@/lib/api/productMappers';
import type { DashboardApiResponse } from '@/types/dashboard';
import type { FichaTecnica } from '@/types';

export interface UseProductHealthResult {
  report: ProductHealthReport;
  dashboard: DashboardHealthView;
  porProdutoId: Map<string, import('@/lib/productHealth').ProductHealth>;
}

/**
 * Hook único para saúde dos produtos.
 * Dashboard, Produtos e futuras telas devem consumir este hook (ou o serviço diretamente).
 */
export function useProductHealth(
  produtos: ProdutoListItem[],
  fichas: Array<Pick<FichaTecnica, 'produto_id' | 'custo_total' | 'custo_embalagem'>>,
  dashApi: DashboardApiResponse | null | undefined,
  useApiKpi: boolean,
  custoMinutoTrabalho = 0,
): UseProductHealthResult {
  return useMemo(() => {
    const report = productHealthService.avaliarCatalogo(produtos, fichas, custoMinutoTrabalho);
    const dashboard = productHealthService.buildDashboardView(
      report,
      dashApi ?? null,
      useApiKpi,
      produtos,
      fichas,
    );
    const porProdutoId = productHealthService.mapaPorProdutoId(report);
    return { report, dashboard, porProdutoId };
  }, [produtos, fichas, dashApi, useApiKpi, custoMinutoTrabalho]);
}
