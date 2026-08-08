/**
 * Tipos alinhados ao backend Java (canais de venda e preços por canal).
 */
export type TipoCanalVendaApi =
  | 'BALCAO'
  | 'IFOOD'
  | 'WHATSAPP'
  | 'DELIVERY'
  | 'REVENDA'
  | 'OUTRO';

export interface CanalVendaApi {
  id: string;
  tipo: TipoCanalVendaApi;
  nome: string;
  taxaPercentual: string | number;
  taxaFixa: string | number;
  ativo: boolean;
  version: number | null;
  criadoEm: string;
  atualizadoEm: string;
}

export interface CanalVendaCreateApi {
  tipo: TipoCanalVendaApi;
  nome?: string;
  taxaPercentual?: number;
  taxaFixa?: number;
  ativo?: boolean;
}

export interface CanalVendaUpdateApi {
  tipo: TipoCanalVendaApi;
  nome?: string;
  taxaPercentual: number;
  taxaFixa: number;
  ativo: boolean;
  version?: number | null;
}

export interface ProdutoPrecoCanalItemApi {
  canal: CanalVendaApi;
  precoBaseReferencia: string | number | null;
  precoSugerido: string | number;
  precoSalvo: string | number | null;
  ultimoReajusteEm: string | null;
  version: number | null;
}

export interface ProdutoPrecosCanalApi {
  produtoId: string;
  precoBaseProduto: string | number;
  itens: ProdutoPrecoCanalItemApi[];
}

export interface ProdutoPrecoCanalSalvarApi {
  precoBase: number;
  precoPersonalizado?: number | null;
  version?: number | null;
}

export const ROTULOS_TIPO_CANAL: Record<TipoCanalVendaApi, string> = {
  BALCAO: 'Balcão',
  IFOOD: 'iFood',
  WHATSAPP: 'WhatsApp',
  DELIVERY: 'Delivery',
  REVENDA: 'Revenda',
  OUTRO: 'Outro',
};

export function numeroApi(valor: string | number | null | undefined): number {
  if (valor == null) return 0;
  return typeof valor === 'number' ? valor : Number(valor);
}

/** Canais de referência sem taxa — exibidos somente para consulta, sem edição. */
export function canalReferenciaSemTaxa(canal: CanalVendaApi): boolean {
  if (canal.tipo === 'BALCAO') return true;
  return canal.nome.trim().toLowerCase() === 'pix';
}
