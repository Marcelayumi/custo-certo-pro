/**
 * Tipos alinhados ao backend Java (InsumoResponse / requests).
 */
export type TipoInsumoApi = 'INGREDIENTE' | 'EMBALAGEM';
export type UnidadeMedidaApi = 'G' | 'ML' | 'UNIDADE' | 'MM';

export interface InsumoApi {
  id: string;
  nome: string;
  tipo: TipoInsumoApi;
  unidadeMedida: UnidadeMedidaApi;
  precoLote: string | number;
  quantidadeLote: string | number;
  precoUnitarioCalculado: string | number;
  ativo: boolean;
  version: number | null;
  criadoEm: string;
  atualizadoEm: string;
}

export interface InsumoCreateApi {
  nome: string;
  tipo: TipoInsumoApi;
  unidadeMedida: UnidadeMedidaApi;
  precoLote: number;
  quantidadeLote: number;
}

export interface InsumoUpdateApi {
  nome: string;
  tipo: TipoInsumoApi;
  unidadeMedida: UnidadeMedidaApi;
  precoLote: number;
  quantidadeLote: number;
  ativo: boolean;
  version?: number | null;
}
