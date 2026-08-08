/**
 * Fonte única de sinônimos de colunas para detecção de cabeçalho e
 * classificação de fichas/catálogos. Evita divergência (ex.: "Ingredientes"
 * aceito no detector e rejeitado em abaPareceTabelaFicha).
 */

/** Coluna de item da receita / insumo (ficha ou catálogo). */
export const SINONIMOS_COLUNA_INGREDIENTE = [
  'ingrediente',
  'ingredientes',
  'insumo',
  'insumos',
  'material',
  'componente',
  'materia prima',
  'matéria-prima',
  // Seção de embalagens da ficha (não confundir com "Item" genérico)
  'embalagem',
  'item de embalagem',
  'item embalagem',
] as const;

/** Quantidade na receita ou na compra. */
export const SINONIMOS_COLUNA_QUANTIDADE = [
  'quantidade',
  'quantidade utilizada',
  'qtd',
  'qtde',
  'qtd utilizada',
  'quantidade usada',
  'qtd usada',
  'quantidade na receita',
  'qtd na receita',
  'peso',
  'volume',
  'medida',
] as const;

/** Unidade de medida. */
export const SINONIMOS_COLUNA_UNIDADE = [
  'unidade',
  'unidade medida',
  'unidade de medida',
  'und',
  'unid',
] as const;

/** Produto / receita (coluna ou sinal de ficha). */
export const SINONIMOS_COLUNA_PRODUTO = [
  'produto',
  'produtos',
  'nome do produto',
  'nome produto',
  'receita',
  'prato',
] as const;

/** Sinais extras só para pontuar linha de cabeçalho (não classificam ficha sozinhos). */
export const SINONIMOS_SINAL_CABECALHO_NOME_GENERICO = [
  'nome',
  'descricao',
  'descrição',
  'item',
] as const;

export const SINONIMOS_SINAL_CABECALHO_CUSTO_PRECO = [
  'custo',
  'custo unitario',
  'custo unitário',
  'custo total',
  'preco',
  'preço',
  'valor',
  'preco unitario',
  'preço unitário',
] as const;
