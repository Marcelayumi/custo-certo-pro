import { logApi } from '@/lib/api/config';
import { recordFichaSaveJava } from '@/lib/legacy/stabilizationMetrics';
import type { FichaResumo } from '@/lib/products/enrichProdutos';

export function logFichaCatalogConsistency(input: {
  scope?: string;
  fichas: FichaResumo[];
  produtoIds: Set<string> | string[];
  isOffline?: boolean;
}): void {
  const produtoIds = input.produtoIds instanceof Set ? input.produtoIds : new Set(input.produtoIds);
  const prefix = input.scope ? `[${input.scope}] ` : '';

  const fichasOrfas = input.fichas.filter((f) => !produtoIds.has(f.produto_id));

  logApi(
    'ficha-catalog',
    `${prefix}fichas=${input.fichas.length}${input.isOffline ? ' | API offline' : ''}`
  );

  if (fichasOrfas.length > 0) {
    const amostra = fichasOrfas.slice(0, 5).map((f) => `produto_id ${f.produto_id}`);
    console.warn(
      `[CustoCerto ficha-catalog]${prefix} Ficha(s) sem produto no catálogo atual:`,
      amostra,
      fichasOrfas.length > 5 ? `… +${fichasOrfas.length - 5}` : ''
    );
    console.warn(
      `[CustoCerto ficha-catalog]${prefix} Possível divergência de IDs entre fichas API e catálogo de produtos.`
    );
  }
}

export function logFichaSaveApi(produtoId: string): void {
  recordFichaSaveJava();
  logApi('ficha-write', `save concluído via API Java — produto=${produtoId}`);
}
