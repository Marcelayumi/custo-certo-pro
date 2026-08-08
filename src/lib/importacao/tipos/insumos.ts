import type { UnidadeCompra } from '@/lib/insumos/compraInsumo';
import type { DefinicaoTipoImportacao } from '@/lib/importacao/tiposImportacao';
import { parseTipoInsumoExplicito } from '@/lib/importacao/insumos/classificarTipoInsumoImportacao';

export const CAMPOS_INSUMO = {
  nome: 'nome',
  preco: 'preco',
  quantidade: 'quantidade',
  unidade: 'unidade',
  unidade_uso: 'unidade_uso',
  categoria: 'categoria',
} as const;

export type CampoInsumoId = (typeof CAMPOS_INSUMO)[keyof typeof CAMPOS_INSUMO];

export type RegistroInsumoImportacao = {
  nome: string;
  preco: number;
  quantidade: number;
  unidade: UnidadeCompra;
  categoria: 'ingrediente' | 'embalagem';
  /** True quando a classificação depende de confirmação do usuário. */
  categoriaAmbigua?: boolean;
  /** Textos brutos / interpretação — para revisão e correção. */
  precoBruto?: string;
  quantidadeBruta?: string;
  unidadeCompraBruta?: string;
  unidadeUsoBruta?: string;
  interpretacao?: import('@/lib/importacao/insumos/interpretarCompraInsumo').InterpretacaoCompraInsumo;
};

export function rotuloUnidadeCompra(unidade: UnidadeCompra): string {
  return unidade === 'unidade' ? 'un' : unidade;
}
export const DEFINICAO_IMPORTACAO_INSUMOS: DefinicaoTipoImportacao = {
  id: 'insumos',
  titulo: 'Ingredientes e Embalagens',
  descricao: 'Importe sua lista de ingredientes e embalagens a partir de uma planilha.',
  campos: [
    { id: CAMPOS_INSUMO.nome, rotulo: 'Nome', obrigatorio: true },
    { id: CAMPOS_INSUMO.preco, rotulo: 'Preço', obrigatorio: true },
    { id: CAMPOS_INSUMO.quantidade, rotulo: 'Quantidade', obrigatorio: true },
    { id: CAMPOS_INSUMO.unidade, rotulo: 'Unidade de compra', obrigatorio: true },
    {
      id: CAMPOS_INSUMO.unidade_uso,
      rotulo: 'Unidade de uso',
      obrigatorio: false,
      opcional: true,
    },
    { id: CAMPOS_INSUMO.categoria, rotulo: 'Categoria', obrigatorio: false, opcional: true },
  ],
  sinonimosPorCampo: {
    [CAMPOS_INSUMO.nome]: [
      'nome',
      'ingrediente',
      'produto',
      'descricao',
      'descrição',
      'item',
      'material',
      'embalagem',
      'item de embalagem',
      'insumo',
      'materia prima',
      'matéria-prima',
    ],
    [CAMPOS_INSUMO.preco]: [
      'preco',
      'preço',
      'valor',
      'preco pago',
      'preço pago',
      'valor pago',
      'preco embalagem',
      'preço embalagem',
      'preco da embalagem',
      'preço da embalagem',
      'preco da embalagem r',
      'preço da embalagem r',
      'preco da embalagem rs',
      'preço da embalagem (r$)',
      'preco do pacote',
      'preço do pacote',
      'valor da compra',
      'custo da embalagem',
      'custo embalagem',
    ],
    [CAMPOS_INSUMO.quantidade]: [
      'quantidade',
      'peso',
      'conteudo',
      'conteúdo',
      'qtd',
      'volume',
      'tamanho',
      'quantidade embalagem',
      'quantidade da embalagem',
      'qtd da embalagem',
      'qtd. da embalagem',
      'peso embalagem',
      'qtd por pacote',
      'quantidade por pacote',
    ],
    [CAMPOS_INSUMO.unidade]: [
      'unidade de compra',
      'unidade compra',
      'unidade medida',
      'unidade de medida',
      'unidade',
      'un',
      'und',
      'medida',
      'kg',
      'g',
      'litros',
      'litro',
      'ml',
    ],
    [CAMPOS_INSUMO.unidade_uso]: [
      'unidade de uso',
      'unidade uso',
      'unidade na receita',
      'unidade receita',
      'unidade base',
    ],
    [CAMPOS_INSUMO.categoria]: [
      'categoria',
      'tipo',
      'classificacao',
      'classificação',
      'grupo',
    ],
  },
};

const UNIDADES_VALIDAS: UnidadeCompra[] = ['g', 'kg', 'ml', 'L', 'unidade', 'mm', 'cm', 'm'];

const SINONIMOS_UNIDADE: Record<string, UnidadeCompra> = {
  g: 'g',
  gr: 'g',
  grs: 'g',
  grama: 'g',
  gramas: 'g',
  kg: 'kg',
  kilo: 'kg',
  kilos: 'kg',
  quilo: 'kg',
  quilos: 'kg',
  quilograma: 'kg',
  quilogramas: 'kg',
  ml: 'ml',
  mililitro: 'ml',
  mililitros: 'ml',
  l: 'L',
  lt: 'L',
  lts: 'L',
  litro: 'L',
  litros: 'L',
  un: 'unidade',
  und: 'unidade',
  uns: 'unidade',
  unidade: 'unidade',
  unidades: 'unidade',
  pc: 'unidade',
  pcs: 'unidade',
  peca: 'unidade',
  peça: 'unidade',
  pecas: 'unidade',
  peças: 'unidade',
  mm: 'mm',
  milimetro: 'mm',
  milimetros: 'mm',
  cm: 'cm',
  centimetro: 'cm',
  centimetros: 'cm',
  m: 'm',
  metro: 'm',
  metros: 'm',
};

export function parseUnidadeImportacao(valor: string): UnidadeCompra | null {
  const chave = valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]/g, '');
  if (!chave) return null;
  return SINONIMOS_UNIDADE[chave] ?? null;
}

export function parseCategoriaImportacao(
  valor: string,
): 'ingrediente' | 'embalagem' | null {
  // Só aceita rótulos explícitos de TIPO (Ingrediente / Embalagem).
  // Categorias de negócio ("Recheios e Caldas") retornam null.
  return parseTipoInsumoExplicito(valor);
}

export function unidadesCompraValidas(): UnidadeCompra[] {
  return [...UNIDADES_VALIDAS];
}

/** Linhas de exemplo da planilha modelo. */
export const LINHAS_MODELO_INSUMOS: Array<Record<string, string>> = [
  {
    Nome: 'Farinha de Trigo',
    Preço: '24,90',
    Quantidade: '5',
    Unidade: 'kg',
    Categoria: 'Ingrediente',
  },
  {
    Nome: 'Leite Condensado',
    Preço: '8,50',
    Quantidade: '395',
    Unidade: 'g',
    Categoria: 'Ingrediente',
  },
  {
    Nome: 'Açúcar Refinado',
    Preço: '4,79',
    Quantidade: '1',
    Unidade: 'kg',
    Categoria: 'Ingrediente',
  },
  {
    Nome: 'Embalagem G100',
    Preço: '1,20',
    Quantidade: '100',
    Unidade: 'un',
    Categoria: 'Embalagem',
  },
  {
    Nome: 'Caixa Kraft P',
    Preço: '0,85',
    Quantidade: '50',
    Unidade: 'un',
    Categoria: 'Embalagem',
  },
];
