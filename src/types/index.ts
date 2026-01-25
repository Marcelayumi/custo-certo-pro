export type UnidadeMedida = 'kg' | 'g' | 'ml' | 'l' | 'unidade';

export interface Ingrediente {
  id: string;
  nome: string;
  unidadeMedida: UnidadeMedida;
  custoCompra: number;
  quantidadeComprada: number;
  custoUnitario: number; // Calculado automaticamente
}

export interface Produto {
  id: string;
  nome: string;
  tamanho: string;
  precoVenda: number;
  taxaIfood: number;
}

export interface ItemFichaTecnica {
  ingredienteId: string;
  quantidade: number;
  custoTotal: number; // Calculado
}

export interface FichaTecnica {
  id: string;
  produtoId: string;
  itens: ItemFichaTecnica[];
  custoEmbalagem: number;
  custoTotal: number; // Soma dos custos dos itens + embalagem
}

export interface DadosApp {
  ingredientes: Ingrediente[];
  produtos: Produto[];
  fichasTecnicas: FichaTecnica[];
}
