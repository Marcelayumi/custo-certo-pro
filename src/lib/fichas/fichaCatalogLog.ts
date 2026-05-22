import { logApi } from '@/lib/api/config';
import type { FichaResumo } from '@/lib/products/enrichProdutos';
import type { TechnicalSheetsDataSource } from '@/hooks/useTechnicalSheets';

export function logFichaCatalogConsistency(input: {
  scope?: string;
  dataSource: TechnicalSheetsDataSource;
  fichas: FichaResumo[];
  produtoIds: Set<string> | string[];
  isOffline?: boolean;
}): void {
  const produtoIds = input.produtoIds instanceof Set ? input.produtoIds : new Set(input.produtoIds);
  const prefix = input.scope ? `[${input.scope}] ` : '';

  const fichasOrfas = input.fichas.filter((f) => !produtoIds.has(f.produto_id));
  const produtosSemFichaNoResumo =
    input.dataSource === 'api'
      ? `fichas API=${input.fichas.length}`
      : `fichas Supabase=${input.fichas.length}`;

  logApi(
    'ficha-catalog',
    `${prefix}origem fichas=${input.dataSource} | ${produtosSemFichaNoResumo}${input.isOffline ? ' | API offline' : ''}`
  );

  if (fichasOrfas.length > 0) {
    const amostra = fichasOrfas.slice(0, 5).map((f) => `produto_id ${f.produto_id}`);
    console.warn(
      `[CustoCerto ficha-catalog]${prefix} Ficha(s) sem produto no catálogo atual:`,
      amostra,
      fichasOrfas.length > 5 ? `… +${fichasOrfas.length - 5}` : ''
    );
  }

  if (input.dataSource === 'api' && fichasOrfas.length > 0) {
    console.warn(
      `[CustoCerto ficha-catalog]${prefix} Possível divergência de IDs entre fichas API e catálogo de produtos.`
    );
  }
}

export function logFichaFallbackActive(reason: string): void {
  logApi('ficha-catalog', `fallback Supabase ativo: ${reason}`);
}

export function logFichaSaveApi(produtoId: string): void {
  logApi('ficha-write', `save concluído via API Java — produto=${produtoId}`);
}

export function logFichaSaveFallback(reason: string): void {
  logApi('ficha-write', `save via Supabase — ${reason}`);
}
