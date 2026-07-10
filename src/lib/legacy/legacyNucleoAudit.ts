/**
 * Inventário do cleanup faseado do núcleo (referência estática).
 * Não executa em runtime — documentação para manutenção.
 */

export const LEGACY_KEEP_TEMPORARILY = [
  'src/hooks/useProdutos.ts — rollback VITE_USE_API_PRODUCTS=false',
  'src/hooks/useProdutos.ts#useProdutosTaxas — taxas Supabase no rollback',
  'src/hooks/useIngredientes.ts — rollback VITE_USE_API_INSUMOS=false',
  'src/hooks/useFichasTecnicas.ts — fallback leitura + write rollback FICHA_WRITE=false',
  'src/lib/products/queryKeys.ts — PRODUCTS_SUPABASE_QUERY_KEY, FICHAS_TECNICAS_QUERY_KEY',
  'src/lib/insumos/queryKeys.ts — INSUMOS_SUPABASE_QUERY_KEY',
  'Flags VITE_USE_API_* — rollback por .env',
] as const;

export const LEGACY_SAFE_TO_REMOVE_LATER = [
  'Prefixo [EMB] em useInsumos branch Supabase — após desligar INSUMOS=false em todos ambientes',
  'useFichasTecnicas list query — após desligar fallback de leitura e FICHA_WRITE rollback',
  'Invalidação PRODUCTS_SUPABASE em mutations API-only — após remoção dos hooks legados',
  'Comentários Fase 2/3 obsoletos — cosmético',
] as const;

export const LEGACY_NOT_IN_SCOPE = [
  'Supabase Auth',
  'useCustos / useFaturamento / useConfiguracoesNegocio',
  'useRelatorioTodosMeses',
] as const;
