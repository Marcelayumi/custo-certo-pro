export type UnidadeBase = 'g' | 'ml' | 'unidade' | 'mm';
export type TipoProduto = 'unitario' | 'receita' | 'revenda' | 'preparo';
export type UnidadeRendimento = 'g' | 'ml' | 'unidade';
export type TipoCustoVariavel = 'percentual' | 'fixo';
export type CategoriaProduto = 'doce' | 'salgado' | null;

export interface Ingrediente {
  id: string;
  nome: string;
  unidade_base: UnidadeBase;
  custo_embalagem: number;
  quantidade_embalagem: number;
  custo_unitario: number;
  created_at: string;
  updated_at: string;
}

export interface CustoFixo {
  id: string;
  nome: string;
  valor: number;
  ativo: boolean;
  created_at: string;
  updated_at: string;
}

export interface CustoVariavel {
  id: string;
  nome: string;
  tipo: TipoCustoVariavel;
  valor: number;
  ativo: boolean;
  created_at: string;
  updated_at: string;
}

export interface Configuracao {
  id: string;
  chave: string;
  valor: string;
  created_at: string;
  updated_at: string;
}

export interface Produto {
  id: string;
  nome: string;
  tipo: TipoProduto;
  preco_venda: number;
  custo_compra: number | null;
  rendimento: number;
  unidade_rendimento?: UnidadeRendimento | null;
  tempo_producao: number;
  categoria: CategoriaProduto;
  incluir_custo_fixo?: boolean;
  created_at: string;
  updated_at: string;
}

export interface FichaTecnica {
  id: string;
  produto_id: string;
  custo_embalagem: number;
  custo_total: number;
  tempo_producao: number;
  created_at: string;
  updated_at: string;
}

export interface ItemFichaTecnica {
  id: string;
  ficha_tecnica_id: string;
  ingrediente_id: string;
  quantidade: number;
  custo_total: number;
  created_at: string;
}

export interface ProdutoTaxa {
  id: string;
  produto_id: string;
  custo_variavel_id: string;
  created_at: string;
}

export interface FaturamentoDiario {
  id: string;
  data: string;
  total: number;
  credito: number | null;
  debito: number | null;
  dinheiro: number | null;
  pix: number | null;
  created_at: string;
  updated_at: string;
}

// Tipos com joins
export interface ProdutoCompleto extends Produto {
  fichas_tecnicas?: FichaTecnica[];
  produtos_taxas?: ProdutoTaxa[];
}

export interface ItemFichaTecnicaCompleto extends ItemFichaTecnica {
  ingredientes?: Ingrediente;
}

export interface FichaTecnicaCompleta extends FichaTecnica {
  itens_ficha_tecnica?: ItemFichaTecnicaCompleto[];
  produtos?: Produto;
}
