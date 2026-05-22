import type { ProdutoListItem } from '@/lib/api/productMappers';

/** Ficha mínima para cruzar com o catálogo de produtos. */
export type FichaResumo = {
  id: string;
  produto_id: string;
  custo_total: number;
  custo_embalagem: number;
  /** Campos opcionais quando origem = API Java */
  revisaoAtual?: number;
  custoUnitarioProducao?: number;
  quantidadeItens?: number;
  possuiEmbalagem?: boolean;
  atualizadoEm?: string;
  produtoNome?: string;
};

/**
 * Anexa fichas técnicas (API ou Supabase) ao catálogo unificado de produtos.
 * Preserva `fichas_tecnicas` já vindas do join Supabase quando existirem.
 */
export function enrichProdutosComFichas(
  produtos: ProdutoListItem[],
  fichas: FichaResumo[]
): ProdutoListItem[] {
  const fichaPorProduto = new Map(fichas.map((f) => [f.produto_id, f]));

  return produtos.map((p) => {
    const embedded = p.fichas_tecnicas ?? [];
    if (embedded.length > 0) {
      return p;
    }
    const ficha = fichaPorProduto.get(p.id);
    if (!ficha) {
      return { ...p, fichas_tecnicas: [] };
    }
    return {
      ...p,
      fichas_tecnicas: [
        {
          id: ficha.id,
          custo_total: Number(ficha.custo_total),
          custo_embalagem: Number(ficha.custo_embalagem),
        },
      ],
    };
  });
}
