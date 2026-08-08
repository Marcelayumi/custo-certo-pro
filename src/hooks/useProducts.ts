/**
 * Produtos via API Java.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getApiErrorMessage, getProdutoDeleteErrorMessage } from '@/lib/api/apiError';
import { logApi, logApiError } from '@/lib/api/config';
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
import { apiQueryRetry } from '@/hooks/apiQueryRetry';
import { useTenantId } from '@/lib/auth/tenantScope';
import { productsApiQueryKey } from '@/lib/products/queryKeys';
import { technicalSheetsApiQueryKey } from '@/lib/fichas/queryKeys';

export { productsApiQueryKey } from '@/lib/products/queryKeys';

export type ProdutoInput = {
  nome: string;
  tipo: TipoProduto;
  preco_venda: number;
  custo_compra?: number | null;
  rendimento?: number;
  tempo_producao?: number;
  categoria?: CategoriaProduto;
  unidade_rendimento?: import('@/types').UnidadeRendimento | null;
  /** Quando true, não exibe o toast padrão de sucesso (a tela trata a mensagem). */
  skipDefaultToast?: boolean;
};

/** Ponto único para a tela de Produtos e demais consumidores. */
export function useProducts() {
  const queryClient = useQueryClient();
  const tenantId = useTenantId();
  const queryKey = productsApiQueryKey(tenantId ?? '__no-tenant__');

  const {
    data: produtos = [],
    isLoading,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey,
    queryFn: async () => {
      const list = await fetchProducts();
      logApi('products', `GET /produtos — ${list.length} item(ns)`);
      return list.map(productApiParaLegado);
    },
    enabled: !!tenantId,
    retry: apiQueryRetry,
    staleTime: 60_000,
  });

  const adicionarMutation = useMutation({
    mutationFn: async (input: ProdutoInput) => {
      const { skipDefaultToast: _skip, ...product } = input;
      const created = await createProduct(criarPayloadApi(product));
      return productApiParaLegado(created);
    },
    onSuccess: (_data, variables) => {
      if (tenantId) {
        queryClient.invalidateQueries({ queryKey: productsApiQueryKey(tenantId) });
      }
      if (!variables.skipDefaultToast) {
        toast.success('Salvo com sucesso');
      }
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
      incluir_custo_fixo?: boolean;
    } & ProdutoInput) => {
      const { id, version, ativo, incluir_custo_fixo, ...form } = input;
      const existente = produtos.find((produto) => produto.id === id);
      const updated = await updateProduct(
        id,
        atualizarPayloadApiFromForm(form, {
          version,
          ativo,
          incluir_custo_fixo: incluir_custo_fixo ?? existente?.incluir_custo_fixo,
        }),
      );
      return productApiParaLegado(updated);
    },
    onSuccess: () => {
      if (tenantId) {
        queryClient.invalidateQueries({ queryKey: productsApiQueryKey(tenantId) });
      }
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
      if (tenantId) {
        queryClient.invalidateQueries({ queryKey: productsApiQueryKey(tenantId) });
        queryClient.invalidateQueries({ queryKey: technicalSheetsApiQueryKey(tenantId) });
      }
      toast.success('Item excluído com sucesso');
    },
    onError: (err) => {
      logApiError('products-delete', err);
      toast.error(getProdutoDeleteErrorMessage(err));
    },
  });

  return {
    produtos: produtos as ProdutoListItem[],
    isLoading,
    error,
    errorMessage: error ? getApiErrorMessage(error) : null,
    isOffline: !!error,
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
