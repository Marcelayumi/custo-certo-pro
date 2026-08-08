import type { UnidadeCompra } from '@/lib/insumos/compraInsumo';
import type { DefinicaoTipoImportacao } from '@/lib/importacao/tiposImportacao';

export type RegistroFichaImportacao = {
  nomeProduto: string;
  nomeInsumo: string;
  quantidade: number;
  unidade: UnidadeCompra;
  /**
   * Papel na ficha:
   * - ingrediente / embalagem → catálogo de insumos
   * - preparo → outra ficha (Base para Produção), não ingrediente comum
   */
  papelItem?: 'ingrediente' | 'embalagem' | 'preparo';
};

export const CAMPOS_FICHA = {
  produto: 'produto',
  ingrediente: 'ingrediente',
  quantidade: 'quantidade',
  unidade: 'unidade',
} as const;

export const DEFINICAO_IMPORTACAO_FICHAS: DefinicaoTipoImportacao = {
  id: 'fichas',
  titulo: 'Fichas Técnicas',
  descricao: 'Importe fichas técnicas (produto + ingredientes e quantidades).',
  campos: [
    { id: CAMPOS_FICHA.produto, rotulo: 'Produto', obrigatorio: true },
    { id: CAMPOS_FICHA.ingrediente, rotulo: 'Ingrediente', obrigatorio: true },
    { id: CAMPOS_FICHA.quantidade, rotulo: 'Quantidade', obrigatorio: true },
    { id: CAMPOS_FICHA.unidade, rotulo: 'Unidade', obrigatorio: true },
  ],
  sinonimosPorCampo: {
    [CAMPOS_FICHA.produto]: [
      'produto',
      'nome do produto',
      'nome produto',
      'receita',
      'prato',
      // Não usar "item" sozinho — casa com "Item de Embalagem" e some o produto da ficha.
    ],
    [CAMPOS_FICHA.ingrediente]: [
      'ingrediente',
      'insumo',
      'material',
      'item receita',
      'componente',
      'materia prima',
      'matéria-prima',
      // Nota: "embalagem" NÃO entra aqui — evita empate no mapeamento com coluna Embalagem.
      // A leitura em planilhaDeMatriz copia o nome da seção Embalagens para a coluna Ingrediente.
    ],
    [CAMPOS_FICHA.quantidade]: [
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
    ],
    [CAMPOS_FICHA.unidade]: [
      'unidade',
      'unidade medida',
      'unidade de medida',
      'und',
      'unid',
    ],
  },
};
