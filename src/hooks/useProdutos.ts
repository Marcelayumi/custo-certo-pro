import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Produto, TipoProduto, ProdutoTaxa } from '@/types';
import { toast } from 'sonner';
import {
  FICHAS_TECNICAS_QUERY_KEY,
  PRODUCTS_API_QUERY_KEY,
  PRODUCTS_SUPABASE_QUERY_KEY,
} from '@/lib/products/queryKeys';

export function useProdutos(options?: { enabled?: boolean }) {
  const queryClient = useQueryClient();
  const enabled = options?.enabled !== false;

  const { data: produtos = [], isLoading, error } = useQuery({
    queryKey: PRODUCTS_SUPABASE_QUERY_KEY,
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('produtos')
        .select(`
          *,
          fichas_tecnicas(*),
          produtos_taxas(*, custos_variaveis:custo_variavel_id(*))
        `)
        .order('nome');
      
      if (error) throw error;
      return data as unknown as (Produto & { 
        fichas_tecnicas: Array<{ id: string; custo_total: number; custo_embalagem: number }>;
        produtos_taxas: Array<{ id: string; custo_variavel_id: string; custos_variaveis: { id: string; nome: string; tipo: string; valor: number } }>;
      })[];
    },
  });

  const adicionarMutation = useMutation({
    mutationFn: async (produto: {
      nome: string;
      tipo: TipoProduto;
      preco_venda: number;
      custo_compra?: number | null;
      rendimento?: number;
      tempo_producao?: number;
    }) => {
      const { data, error } = await supabase
        .from('produtos')
        .insert({
          ...produto,
          rendimento: produto.rendimento || 1,
          tempo_producao: produto.tempo_producao || 0,
        })
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PRODUCTS_SUPABASE_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: PRODUCTS_API_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: FICHAS_TECNICAS_QUERY_KEY });
      toast.success('Salvo com sucesso');
    },
    onError: (error) => {
      console.error('Erro ao adicionar produto:', error);
      toast.error('Não foi possível salvar. Tente novamente.');
    },
  });

  const atualizarMutation = useMutation({
    mutationFn: async ({ id, ...dados }: Partial<Produto> & { id: string }) => {
      const { data, error } = await supabase
        .from('produtos')
        .update(dados)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PRODUCTS_SUPABASE_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: PRODUCTS_API_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: FICHAS_TECNICAS_QUERY_KEY });
      toast.success('Alterações atualizadas');
    },
    onError: (error) => {
      console.error('Erro ao atualizar produto:', error);
      toast.error('Não foi possível salvar. Tente novamente.');
    },
  });

  const removerMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('produtos')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PRODUCTS_SUPABASE_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: PRODUCTS_API_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: FICHAS_TECNICAS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ['fichas-tecnicas'] });
      toast.success('Item excluído com sucesso');
    },
    onError: (error) => {
      console.error('Erro ao remover produto:', error);
      toast.error('Não foi possível excluir. Tente novamente.');
    },
  });

  return {
    produtos,
    isLoading,
    error,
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

export function useProdutosTaxas() {
  const queryClient = useQueryClient();

  const vincularMutation = useMutation({
    mutationFn: async ({ produto_id, custo_variavel_id }: { produto_id: string; custo_variavel_id: string }) => {
      const { data, error } = await supabase
        .from('produtos_taxas')
        .insert({ produto_id, custo_variavel_id })
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PRODUCTS_SUPABASE_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: PRODUCTS_API_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: FICHAS_TECNICAS_QUERY_KEY });
    },
    onError: (error) => {
      console.error('Erro ao vincular taxa:', error);
    },
  });

  const desvincularMutation = useMutation({
    mutationFn: async ({ produto_id, custo_variavel_id }: { produto_id: string; custo_variavel_id: string }) => {
      const { error } = await supabase
        .from('produtos_taxas')
        .delete()
        .eq('produto_id', produto_id)
        .eq('custo_variavel_id', custo_variavel_id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PRODUCTS_SUPABASE_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: PRODUCTS_API_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: FICHAS_TECNICAS_QUERY_KEY });
    },
    onError: (error) => {
      console.error('Erro ao desvincular taxa:', error);
    },
  });

  const sincronizarTaxas = async (produto_id: string, taxas_ids: string[]) => {
    // Buscar taxas atuais
    const { data: atuais } = await supabase
      .from('produtos_taxas')
      .select('custo_variavel_id')
      .eq('produto_id', produto_id);

    const atuaisIds = atuais?.map(t => t.custo_variavel_id) || [];

    // Adicionar novas
    for (const id of taxas_ids) {
      if (!atuaisIds.includes(id)) {
        await vincularMutation.mutateAsync({ produto_id, custo_variavel_id: id });
      }
    }

    // Remover antigas
    for (const id of atuaisIds) {
      if (!taxas_ids.includes(id)) {
        await desvincularMutation.mutateAsync({ produto_id, custo_variavel_id: id });
      }
    }

    queryClient.invalidateQueries({ queryKey: ['produtos'] });
  };

  return {
    vincular: vincularMutation.mutate,
    desvincular: desvincularMutation.mutate,
    sincronizarTaxas,
  };
}
