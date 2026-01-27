import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { FichaTecnica, ItemFichaTecnica, Ingrediente } from '@/types';
import { toast } from 'sonner';

interface ItemFichaInput {
  ingrediente_id: string;
  quantidade: number;
}

export function useFichasTecnicas() {
  const queryClient = useQueryClient();

  const { data: fichas = [], isLoading, error } = useQuery({
    queryKey: ['fichas-tecnicas'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('fichas_tecnicas')
        .select(`
          *,
          produtos(*),
          itens_ficha_tecnica(
            *,
            ingredientes(*)
          )
        `)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data as (FichaTecnica & { 
        produtos: { id: string; nome: string; tipo: string; rendimento: number };
        itens_ficha_tecnica: Array<ItemFichaTecnica & { ingredientes: Ingrediente }>;
      })[];
    },
  });

  const obterFichaPorProduto = useCallback((produtoId: string) => {
    return fichas.find(f => f.produto_id === produtoId);
  }, [fichas]);

  const salvarMutation = useMutation({
    mutationFn: async ({
      produto_id,
      itens,
      custo_embalagem,
    }: {
      produto_id: string;
      itens: ItemFichaInput[];
      custo_embalagem: number;
    }) => {
      // Buscar ingredientes para calcular custos
      const { data: ingredientes } = await supabase
        .from('ingredientes')
        .select('*')
        .in('id', itens.map(i => i.ingrediente_id));

      const ingredientesMap = new Map(ingredientes?.map(i => [i.id, i]) || []);

      // Calcular custo total
      let custoTotal = custo_embalagem;
      const itensComCusto = itens.map(item => {
        const ingrediente = ingredientesMap.get(item.ingrediente_id);
        const custoItem = ingrediente 
          ? Number(ingrediente.custo_unitario) * item.quantidade 
          : 0;
        custoTotal += custoItem;
        return { ...item, custo_total: custoItem };
      });

      // Verificar se já existe ficha
      const { data: fichaExistente } = await supabase
        .from('fichas_tecnicas')
        .select('id')
        .eq('produto_id', produto_id)
        .maybeSingle();

      let fichaId: string;

      if (fichaExistente) {
        // Atualizar ficha existente
        const { error: updateError } = await supabase
          .from('fichas_tecnicas')
          .update({ custo_embalagem, custo_total: custoTotal })
          .eq('id', fichaExistente.id);

        if (updateError) throw updateError;
        fichaId = fichaExistente.id;

        // Remover itens antigos
        await supabase
          .from('itens_ficha_tecnica')
          .delete()
          .eq('ficha_tecnica_id', fichaId);
      } else {
        // Criar nova ficha
        const { data: novaFicha, error: insertError } = await supabase
          .from('fichas_tecnicas')
          .insert({ produto_id, custo_embalagem, custo_total: custoTotal })
          .select()
          .single();

        if (insertError) throw insertError;
        fichaId = novaFicha.id;
      }

      // Inserir novos itens
      if (itensComCusto.length > 0) {
        const { error: itensError } = await supabase
          .from('itens_ficha_tecnica')
          .insert(itensComCusto.map(item => ({
            ficha_tecnica_id: fichaId,
            ingrediente_id: item.ingrediente_id,
            quantidade: item.quantidade,
            custo_total: item.custo_total,
          })));

        if (itensError) throw itensError;
      }

      return fichaId;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fichas-tecnicas'] });
      queryClient.invalidateQueries({ queryKey: ['produtos'] });
      toast.success('Ficha técnica salva com sucesso!');
    },
    onError: (error) => {
      console.error('Erro ao salvar ficha técnica:', error);
      toast.error('Erro ao salvar ficha técnica');
    },
  });

  const removerMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('fichas_tecnicas')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fichas-tecnicas'] });
      queryClient.invalidateQueries({ queryKey: ['produtos'] });
      toast.success('Ficha técnica removida!');
    },
    onError: (error) => {
      console.error('Erro ao remover ficha técnica:', error);
      toast.error('Erro ao remover ficha técnica');
    },
  });

  return {
    fichas,
    isLoading,
    error,
    obterFichaPorProduto,
    salvar: salvarMutation.mutate,
    remover: removerMutation.mutate,
    salvando: salvarMutation.isPending,
    removendo: removerMutation.isPending,
  };
}
