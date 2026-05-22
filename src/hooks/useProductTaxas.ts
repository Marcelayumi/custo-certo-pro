import { useQuery } from '@tanstack/react-query';
import { isApiProductsEnabled, logApi } from '@/lib/api/config';
import { fetchProductTaxasVenda, replaceProductTaxasVenda } from '@/services/api/productService';
import { fetchTaxasVenda } from '@/services/api/taxaVendaService';

/** Taxas percentuais do catálogo Java para checkboxes na tela Produtos. */
export function useProductTaxasCatalogo() {
  return useQuery({
    queryKey: ['taxas-venda-api'],
    enabled: isApiProductsEnabled(),
    queryFn: async () => {
      const list = await fetchTaxasVenda();
      const percentuais = list.filter(
        (t) => t.ativa && t.tipo === 'PERCENTUAL_SOBRE_PRECO'
      );
      logApi('taxas-venda', `${percentuais.length} taxa(s) percentual(is) ativa(s)`);
      return percentuais.map((t) => ({
        id: t.id,
        nome: t.nome,
        tipo: 'percentual' as const,
        valor: typeof t.valor === 'number' ? t.valor : Number(t.valor),
        ativo: t.ativa,
      }));
    },
  });
}

export async function loadProductTaxaIds(produtoId: string): Promise<string[]> {
  const res = await fetchProductTaxasVenda(produtoId);
  return res.taxas.filter((t) => t.ativa).map((t) => t.taxaVendaId);
}

export async function syncProductTaxas(produtoId: string, taxaVendaIds: string[]): Promise<void> {
  await replaceProductTaxasVenda(produtoId, { taxaVendaIds });
  logApi('products-taxas', `Taxas sincronizadas para produto ${produtoId}`, taxaVendaIds);
}
