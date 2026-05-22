import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Ingrediente, UnidadeBase } from '@/types';
import { toast } from 'sonner';
import { INSUMOS_SUPABASE_QUERY_KEY } from '@/lib/insumos/queryKeys';
import { FICHAS_TECNICAS_QUERY_KEY } from '@/lib/products/queryKeys';

export function useIngredientes() {
  const queryClient = useQueryClient();

  const { data: ingredientes = [], isLoading, error } = useQuery({
    queryKey: INSUMOS_SUPABASE_QUERY_KEY,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('ingredientes')
        .select('*')
        .order('nome');
      
      if (error) throw error;
      return data as Ingrediente[];
    },
  });

  const adicionarMutation = useMutation({
    mutationFn: async (ingrediente: {
      nome: string;
      unidade_base: UnidadeBase;
      custo_embalagem: number;
      quantidade_embalagem: number;
    }) => {
      const custo_unitario = ingrediente.quantidade_embalagem > 0
        ? ingrediente.custo_embalagem / ingrediente.quantidade_embalagem
        : 0;

      const { data, error } = await supabase
        .from('ingredientes')
        .insert({ ...ingrediente, custo_unitario })
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: INSUMOS_SUPABASE_QUERY_KEY });
      toast.success('Salvo com sucesso');
    },
    onError: (error) => {
      console.error('Erro ao adicionar ingrediente:', error);
      toast.error('Não foi possível salvar. Tente novamente.');
    },
  });

  const atualizarMutation = useMutation({
    mutationFn: async ({ id, ...dados }: Partial<Ingrediente> & { id: string }) => {
      const updateData: Record<string, unknown> = { ...dados };
      
      if (dados.custo_embalagem !== undefined && dados.quantidade_embalagem !== undefined) {
        updateData.custo_unitario = dados.quantidade_embalagem > 0
          ? dados.custo_embalagem / dados.quantidade_embalagem
          : 0;
      }

      const { data, error } = await supabase
        .from('ingredientes')
        .update(updateData)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: INSUMOS_SUPABASE_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: FICHAS_TECNICAS_QUERY_KEY });
      toast.success('Alterações atualizadas');
    },
    onError: (error) => {
      console.error('Erro ao atualizar ingrediente:', error);
      toast.error('Não foi possível salvar. Tente novamente.');
    },
  });

  const removerMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('ingredientes')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: INSUMOS_SUPABASE_QUERY_KEY });
      toast.success('Item excluído com sucesso');
    },
    onError: (error) => {
      console.error('Erro ao remover ingrediente:', error);
      toast.error('Não foi possível excluir. Este item está sendo usado em alguma ficha técnica.');
    },
  });

  return {
    ingredientes,
    isLoading,
    error,
    adicionar: adicionarMutation.mutate,
    atualizar: atualizarMutation.mutate,
    remover: removerMutation.mutate,
    adicionando: adicionarMutation.isPending,
    atualizando: atualizarMutation.isPending,
    removendo: removerMutation.isPending,
  };
}
