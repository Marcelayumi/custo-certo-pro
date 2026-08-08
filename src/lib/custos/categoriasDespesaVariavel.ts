import type { CategoriaDespesaVariavelApi } from '@/types/custo';

/** Slug estável no frontend — base para agrupamentos e gráficos futuros. */
export type CategoriaDespesaVariavelLegado =
  | 'ingredientes'
  | 'embalagens_descartaveis'
  | 'limpeza_higiene'
  | 'outros';

export type CategoriaDespesaVariavelOpcao = {
  id: CategoriaDespesaVariavelLegado;
  api: CategoriaDespesaVariavelApi;
  rotulo: string;
};

/** Catálogo fixo da Fase 1 — sem personalização. */
export const CATEGORIAS_DESPESA_VARIAVEL: readonly CategoriaDespesaVariavelOpcao[] = [
  { id: 'ingredientes', api: 'INGREDIENTES', rotulo: '🥣 Ingredientes' },
  { id: 'embalagens_descartaveis', api: 'EMBALAGENS_DESCARTAVEIS', rotulo: '📦 Embalagens e descartáveis' },
  { id: 'limpeza_higiene', api: 'LIMPEZA_HIGIENE', rotulo: '🧼 Limpeza e higiene' },
  { id: 'outros', api: 'OUTROS', rotulo: '📌 Outros' },
] as const;

const LEGADO_PARA_API = Object.fromEntries(
  CATEGORIAS_DESPESA_VARIAVEL.map((c) => [c.id, c.api]),
) as Record<CategoriaDespesaVariavelLegado, CategoriaDespesaVariavelApi>;

const API_PARA_LEGADO = Object.fromEntries(
  CATEGORIAS_DESPESA_VARIAVEL.map((c) => [c.api, c.id]),
) as Record<CategoriaDespesaVariavelApi, CategoriaDespesaVariavelLegado>;

export function categoriaDespesaLegadoParaApi(
  categoria: CategoriaDespesaVariavelLegado,
): CategoriaDespesaVariavelApi {
  return LEGADO_PARA_API[categoria];
}

export function categoriaDespesaApiParaLegado(
  categoria: CategoriaDespesaVariavelApi,
): CategoriaDespesaVariavelLegado {
  return API_PARA_LEGADO[categoria];
}

export function rotuloCategoriaDespesaVariavel(
  categoria?: CategoriaDespesaVariavelLegado | null,
): string | null {
  if (!categoria) return null;
  return CATEGORIAS_DESPESA_VARIAVEL.find((c) => c.id === categoria)?.rotulo ?? null;
}

export function isCategoriaDespesaVariavelLegado(
  value: string | null | undefined,
): value is CategoriaDespesaVariavelLegado {
  return CATEGORIAS_DESPESA_VARIAVEL.some((c) => c.id === value);
}
