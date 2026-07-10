/**

 * Tipos alinhados ao backend Java (ficha técnica).

 */



/** GET /api/v1/fichas-tecnicas — resumo por produto. */
export interface FichaTecnicaListItemApi {
  produtoId: string;
  produtoNome: string;
  revisaoAtual: number;
  custoTotalMateriais: string | number;
  custoUnitarioProducao: string | number;
  quantidadeItens: number;
  possuiEmbalagem: boolean;
  atualizadoEm: string;
}

export type TipoItemComposicaoApi = 'INSUMO' | 'EMBALAGEM' | 'PREPARO';
export type UnidadeMedidaApi = 'G' | 'ML' | 'UNIDADE';

/** Item da composição (detalhe e upsert). */
export interface FichaTecnicaItemApi {
  tipoItem: TipoItemComposicaoApi;
  insumoId: string | null;
  preparoProdutoId: string | null;
  nome: string;
  tipoInsumo: 'INGREDIENTE' | 'EMBALAGEM' | null;
  unidadeMedida: UnidadeMedidaApi | null;
  quantidade: string | number;
  custoLinha: string | number;
  ordem: number;
}

/** GET /api/v1/produtos/{id}/ficha-tecnica */
export interface FichaTecnicaDetailApi {
  produtoId: string;
  revisaoAtual: number;
  custoTotalMateriais: string | number;
  custoUnitarioProducao: string | number;
  itens: FichaTecnicaItemApi[];
  atualizadoEm: string;
}

/** PUT /api/v1/produtos/{id}/ficha-tecnica */
export interface FichaTecnicaItemUpsertApi {
  tipoItem?: TipoItemComposicaoApi;
  insumoId?: string | null;
  preparoProdutoId?: string | null;
  quantidade: number;
}

export interface FichaTecnicaUpsertApi {
  itens: FichaTecnicaItemUpsertApi[];
}
