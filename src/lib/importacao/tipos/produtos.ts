import type { UnidadeCompra } from '@/lib/insumos/compraInsumo';
import type { DefinicaoTipoImportacao } from '@/lib/importacao/tiposImportacao';
import type { CategoriaProduto, TipoProduto } from '@/types';

export type RegistroProdutoImportacao = {
  nome: string;
  categoria: CategoriaProduto;
  precoVenda: number | null;
  tipo: TipoProduto;
};

export const CAMPOS_PRODUTO = {
  nome: 'nome',
  categoria: 'categoria',
  preco: 'preco',
  tipo: 'tipo',
} as const;

export const DEFINICAO_IMPORTACAO_PRODUTOS: DefinicaoTipoImportacao = {
  id: 'produtos',
  titulo: 'Produtos',
  descricao: 'Importe o catálogo de produtos a partir de uma planilha.',
  campos: [
    { id: CAMPOS_PRODUTO.nome, rotulo: 'Nome do Produto', obrigatorio: true },
    { id: CAMPOS_PRODUTO.categoria, rotulo: 'Categoria', obrigatorio: false, opcional: true },
    { id: CAMPOS_PRODUTO.preco, rotulo: 'Preço de venda', obrigatorio: false, opcional: true },
    { id: CAMPOS_PRODUTO.tipo, rotulo: 'Tipo', obrigatorio: false, opcional: true },
  ],
  sinonimosPorCampo: {
    [CAMPOS_PRODUTO.nome]: [
      'nome',
      'produto',
      'nome do produto',
      'nome produto',
      'descricao',
      'descrição',
      'item',
    ],
    [CAMPOS_PRODUTO.categoria]: [
      'categoria',
      'linha',
      'doce',
      'salgado',
      'classificacao',
      'classificação',
    ],
    [CAMPOS_PRODUTO.preco]: [
      'preco',
      'preço',
      'preco de venda',
      'preço de venda',
      'preco venda',
      'preço venda',
      'valor',
      'valor de venda',
    ],
    [CAMPOS_PRODUTO.tipo]: ['tipo', 'tipo produto', 'tipo do produto'],
  },
};

export function parseCategoriaProdutoImportacao(valor: string): CategoriaProduto {
  const n = valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  if (!n) return null;
  if (n.includes('doce') || n.includes('sobremesa') || n.includes('bolo')) return 'doce';
  if (n.includes('salg')) return 'salgado';
  return null;
}

export function parseTipoProdutoImportacao(valor: string): TipoProduto {
  const n = valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  if (n.includes('revenda') || n.includes('revendido')) return 'revenda';
  if (n.includes('preparo') || n.includes('base')) return 'preparo';
  if (n.includes('receita')) return 'receita';
  return 'unitario';
}

/** Reexport para o motor de fichas reutilizar parser de unidade. */
export type { UnidadeCompra };
