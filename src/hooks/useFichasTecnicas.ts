import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { FichaTecnica, ItemFichaTecnica, Ingrediente } from '@/types';
import { toast } from 'sonner';
import { invalidateFichaCatalogQueries } from '@/lib/fichas/invalidateCatalog';
import {
  FICHAS_TECNICAS_QUERY_KEY,
} from '@/lib/products/queryKeys';

export { FICHAS_TECNICAS_QUERY_KEY } from '@/lib/products/queryKeys';

export type FichaTecnicaComJoin = FichaTecnica & {
  produto_id: string;
  produtos: {
    id: string;
    nome: string;
    tipo: string;
    rendimento: number;
    tempo_producao?: number | null;
  };
  itens_ficha_tecnica: Array<ItemFichaTecnica & { ingredientes: Ingrediente }>;
};


interface ItemFichaInput {
  ingrediente_id: string;
  quantidade: number;
}

export function useFichasTecnicas(options?: { enabled?: boolean }) {
  const queryClient = useQueryClient();
  const listEnabled = options?.enabled !== false;

  const { data: fichas = [], isLoading, error } = useQuery({
    queryKey: FICHAS_TECNICAS_QUERY_KEY,
    enabled: listEnabled,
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
      return data as FichaTecnicaComJoin[];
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
      tempo_producao = 0,
    }: {
      produto_id: string;
      itens: ItemFichaInput[];
      custo_embalagem: number;
      tempo_producao?: number;
    }) => {
      const tempoProducaoMinutos = Math.max(0, Math.floor(Number(tempo_producao) || 0));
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
        // Atualizar ficha existente (tempo de produção fica na tabela produtos)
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
        // Criar nova ficha (tempo de produção fica na tabela produtos)
        const { data: novaFicha, error: insertError } = await supabase
          .from('fichas_tecnicas')
          .insert({ produto_id, custo_embalagem, custo_total: custoTotal })
          .select()
          .single();

        if (insertError) throw insertError;
        fichaId = novaFicha.id;
      }

      // Persistir tempo de produção no produto (coluna já existe em produtos)
      const { error: updateProdutoError } = await supabase
        .from('produtos')
        .update({ tempo_producao: tempoProducaoMinutos })
        .eq('id', produto_id);

      if (updateProdutoError) throw updateProdutoError;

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
    onSuccess: (_id, variables) => {
      invalidateFichaCatalogQueries(queryClient, variables.produto_id);
      toast.success('Salvo com sucesso');
    },
    onError: (error) => {
      console.error('Erro ao salvar ficha técnica:', error);
      toast.error('Não foi possível salvar. Tente novamente.');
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
      invalidateFichaCatalogQueries(queryClient);
      toast.success('Item excluído com sucesso');
    },
    onError: (error) => {
      console.error('Erro ao remover ficha técnica:', error);
      toast.error('Não foi possível excluir. Tente novamente.');
    },
  });

  return {
    fichas,
    isLoading,
    error,
    obterFichaPorProduto,
    salvar: salvarMutation.mutate,
    salvarAsync: salvarMutation.mutateAsync,
    remover: removerMutation.mutate,
    salvando: salvarMutation.isPending,
    removendo: removerMutation.isPending,
  };
}
