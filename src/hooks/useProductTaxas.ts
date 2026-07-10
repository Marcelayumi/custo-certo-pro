import { useQuery } from '@tanstack/react-query';
import { apiQueryRetry } from '@/hooks/apiQueryRetry';
import { logApi } from '@/lib/api/config';
import { fetchProductTaxasVenda, replaceProductTaxasVenda } from '@/services/api/productService';
import { fetchTaxasVenda } from '@/services/api/taxaVendaService';
import type { TaxaVendaTipoApi } from '@/types/product';
import { taxasVendaApiQueryKey } from '@/lib/taxas/queryKeys';
import { useTenantId } from '@/lib/auth/tenantScope';

export interface TaxaVendaLegado {
  id: string;
  nome: string;
  tipo: 'percentual' | 'fixo';
  valor: number;
  ativo: boolean;
}

export interface TaxaSimuladaLegado {
  nome: string;
  tipo: string;
  valorOriginal: number;
  valorSimulado: number;
}

export function taxaVendaTipoParaLegado(tipo: TaxaVendaTipoApi | string): 'percentual' | 'fixo' {
  if (tipo === 'PERCENTUAL_SOBRE_PRECO' || tipo === 'percentual') return 'percentual';
  return 'fixo';
}

export function taxaVendaApiParaLegado(t: {
  id: string;
  nome: string;
  tipo: TaxaVendaTipoApi | string;
  valor: string | number;
  ativa: boolean;
}): TaxaVendaLegado {
  return {
    id: t.id,
    nome: t.nome,
    tipo: taxaVendaTipoParaLegado(t.tipo),
    valor: typeof t.valor === 'number' ? t.valor : Number(t.valor),
    ativo: t.ativa,
  };
}

/** Taxas percentuais ativas do catálogo Java (checkboxes em Produtos / simulação em Precificação). */
export function useProductTaxasCatalogo() {
  const tenantId = useTenantId();

  return useQuery({
    queryKey: taxasVendaApiQueryKey(tenantId ?? '__no-tenant__', 'catalogo'),
    queryFn: async () => {
      const list = await fetchTaxasVenda();
      const percentuais = list
        .filter((t) => t.ativa && t.tipo === 'PERCENTUAL_SOBRE_PRECO')
        .map(taxaVendaApiParaLegado);
      logApi('taxas-venda', `${percentuais.length} taxa(s) percentual(is) ativa(s)`);
      return percentuais;
    },
    enabled: !!tenantId,
    retry: apiQueryRetry,
  });
}

/** Todas as taxas ativas do catálogo Java. */
export function useTaxasVendaAtivas() {
  const tenantId = useTenantId();

  return useQuery({
    queryKey: taxasVendaApiQueryKey(tenantId ?? '__no-tenant__', 'todas'),
    queryFn: async () => {
      const list = await fetchTaxasVenda();
      return list.filter((t) => t.ativa).map(taxaVendaApiParaLegado);
    },
    enabled: !!tenantId,
    retry: apiQueryRetry,
  });
}

export async function loadProductTaxaIds(produtoId: string): Promise<string[]> {
  const res = await fetchProductTaxasVenda(produtoId);
  return res.taxas.filter((t) => t.ativa).map((t) => t.taxaVendaId);
}

export async function loadProductTaxasSimuladas(produtoId: string): Promise<TaxaSimuladaLegado[]> {
  const res = await fetchProductTaxasVenda(produtoId);
  return res.taxas
    .filter((t) => t.ativa)
    .map((t) => ({
      nome: t.nome,
      tipo: taxaVendaTipoParaLegado(t.tipo),
      valorOriginal: typeof t.valor === 'number' ? t.valor : Number(t.valor),
      valorSimulado: typeof t.valor === 'number' ? t.valor : Number(t.valor),
    }));
}

export async function syncProductTaxas(produtoId: string, taxaVendaIds: string[]): Promise<void> {
  await replaceProductTaxasVenda(produtoId, { taxaVendaIds });
  logApi('products-taxas', `Taxas sincronizadas para produto ${produtoId}`, taxaVendaIds);
}

/** Mescla taxas vinculadas ao produto com o catálogo percentual para simulação. */
export function mergeTaxasSimulacao(
  vinculadas: TaxaSimuladaLegado[],
  catalogoPercentual: TaxaVendaLegado[]
): TaxaSimuladaLegado[] {
  const novasTaxas = [...vinculadas];
  catalogoPercentual.forEach((taxa) => {
    if (novasTaxas.some((t) => t.nome === taxa.nome)) return;
    novasTaxas.push({
      nome: taxa.nome,
      tipo: taxa.tipo,
      valorOriginal: 0,
      valorSimulado: 0,
    });
  });
  return novasTaxas;
}
