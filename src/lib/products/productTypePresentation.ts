import type { TipoProduto } from '@/types';

/** Tipos exibidos no formulário de cadastro (3 opções). */
export type TipoProdutoCadastro = 'produto' | 'preparo' | 'revenda';

export const LABEL_PRODUTO = 'Produto';
export const LABEL_BASE_PRODUCAO = 'Base para Produção';
export const LABEL_BASES_PRODUCAO = 'Bases para Produção';
export const LABEL_PRODUTO_REVENDA = 'Produto para Revenda';

const LABELS_TIPO_LEGADO: Record<TipoProduto, string> = {
  unitario: LABEL_PRODUTO,
  receita: LABEL_PRODUTO,
  preparo: LABEL_BASE_PRODUCAO,
  revenda: LABEL_PRODUTO_REVENDA,
};

export function getTipoProdutoLabel(tipo: string): string {
  return LABELS_TIPO_LEGADO[tipo as TipoProduto] ?? tipo;
}

export function tipoLegadoParaCadastro(tipo: TipoProduto): TipoProdutoCadastro {
  if (tipo === 'preparo') return 'preparo';
  if (tipo === 'revenda') return 'revenda';
  return 'produto';
}

/** Mantém regra existente: rendimento &gt; 1 → receita; caso contrário → unitario. */
export function tipoCadastroParaLegado(
  tipo: TipoProdutoCadastro,
  rendimento: number,
): TipoProduto {
  if (tipo === 'preparo') return 'preparo';
  if (tipo === 'revenda') return 'revenda';
  return rendimento > 1 ? 'receita' : 'unitario';
}

export function produtoEhTipoVenda(tipo: TipoProdutoCadastro): boolean {
  return tipo === 'produto' || tipo === 'revenda';
}
