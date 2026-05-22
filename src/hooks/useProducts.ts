/**
 * Produtos: migração gradual via VITE_USE_API_PRODUCTS.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/api/apiError';
import { isApiProductsEnabled, logApi, logApiError } from '@/lib/api/config';
import {
  atualizarPayloadApiFromForm,
  criarPayloadApi,
  productApiParaLegado,
  type ProdutoListItem,
} from '@/lib/api/productMappers';
import {
  createProduct,
  deleteProduct,
  fetchProducts,
  updateProduct,
} from '@/services/api/productService';
import type { CategoriaProduto, TipoProduto } from '@/types';
import { useProdutos as useProdutosSupabase } from '@/hooks/useProdutos';
import {
  FICHAS_TECNICAS_QUERY_KEY,
  PRODUCTS_API_QUERY_KEY,
  PRODUCTS_SUPABASE_QUERY_KEY,
} from '@/lib/products/queryKeys';

export { PRODUCTS_API_QUERY_KEY, PRODUCTS_SUPABASE_QUERY_KEY } from '@/lib/products/queryKeys';

const QUERY_KEY = PRODUCTS_API_QUERY_KEY;

export type ProductsDataSource = 'api' | 'supabase';

export type ProdutoInput = {
  nome: string;
  tipo: TipoProduto;
  preco_venda: number;
  custo_compra?: number | null;
  rendimento?: number;
  tempo_producao?: number;
  categoria?: CategoriaProduto;
};

function useProductsApi() {
  const queryClient = useQueryClient();

  const {
    data: produtos = [],
    isLoading,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: async () => {
      const list = await fetchProducts();
      logApi('products', `GET /produtos — ${list.length} item(ns)`);
      return list.map(productApiParaLegado);
    },
    enabled: isApiProductsEnabled(),
  });

  const adicionarMutation = useMutation({
    mutationFn: async (input: ProdutoInput) => {
      const created = await createProduct(criarPayloadApi(input));
      return productApiParaLegado(created);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEY });
      toast.success('Salvo com sucesso');
    },
    onError: (err) => {
      logApiError('products-create', err);
      toast.error(getApiErrorMessage(err));
    },
  });

  const atualizarMutation = useMutation({
    mutationFn: async (input: {
      id: string;
      version?: number | null;
      ativo?: boolean;
    } & ProdutoInput) => {
      const { id, version, ativo, ...form } = input;
      const updated = await updateProduct(
        id,
        atualizarPayloadApiFromForm(form, { version, ativo })
      );
      return productApiParaLegado(updated);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEY });
      toast.success('Alterações atualizadas');
    },
    onError: (err) => {
      logApiError('products-update', err);
      toast.error(getApiErrorMessage(err));
    },
  });

  const removerMutation = useMutation({
    mutationFn: async (id: string) => {
      await deleteProduct(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: FICHAS_TECNICAS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: PRODUCTS_SUPABASE_QUERY_KEY });
      toast.success('Item excluído com sucesso');
    },
    onError: (err) => {
      logApiError('products-delete', err);
      toast.error(getApiErrorMessage(err));
    },
  });

  return {
    produtos: produtos as ProdutoListItem[],
    isLoading,
    error,
    errorMessage: error ? getApiErrorMessage(error) : null,
    isOffline: !!error,
    dataSource: 'api' as const,
    refetch,
    isFetching,
    adicionar: adicionarMutation.mutate,
    atualizar: atualizarMutation.mutate,
    remover: removerMutation.mutate,
    adicionarAsync: adicionarMutation.mutateAsync,
    atualizarAsync: atualizarMutation.mutateAsync,
    removerAsync: removerMutation.mutateAsync,
    adicionando: adicionarMutation.isPending,
    atualizando: atualizarMutation.isPending,
    removendo: removerMutation.isPending,
  };
}

/** Ponto único para a tela de Produtos e demais consumidores. */
export function useProducts() {
  const apiEnabled = isApiProductsEnabled();
  const supabase = useProdutosSupabase({ enabled: !apiEnabled });
  const api = useProductsApi();

  if (apiEnabled) {
    return api;
  }

  return {
    ...supabase,
    produtos: supabase.produtos as ProdutoListItem[],
    dataSource: 'supabase' as const,
    errorMessage: supabase.error ? String(supabase.error) : null,
    isOffline: false,
    refetch: () => {},
    isFetching: false,
    adicionarAsync: (input) => supabase.adicionarAsync(input) as Promise<ProdutoListItem>,
    atualizarAsync: (input) => supabase.atualizarAsync(input) as Promise<ProdutoListItem>,
    removerAsync: (id) => supabase.removerAsync(id),
  };
}

export function isProductsApiMode(): boolean {
  return isApiProductsEnabled();
}
