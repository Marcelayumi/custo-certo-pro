import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import {
  abaPareceCatalogoInsumos,
  abaPareceTabelaFicha,
  deveUsarFluxoFichasLote,
  planilhaDeAba,
} from '@/lib/importacao/lote/lerFontesImportacao';
import {
  construirFichasLote,
  sugerirMapeamentoLoteFichas,
} from '@/lib/importacao/lote/fichasLote';
import type { ItemImportacao } from '@/lib/importacao/lote/tiposLote';

/**
 * REGRESSÃO: planilha_fichas_tecnicas_reutilizacao.xlsx
 *
 * Cabeçalho real (linha 4):
 * Ingrediente | Quantidade Utilizada | Unidade | Custo Unitário | Custo Total
 *
 * Causa: temPrecoCatalogo tratava "Custo Total" como preço de catálogo
 * (porque "custo total".startsWith("custo ")) e descartava a aba em multi-aba
 * com "Não encontramos dados em …".
 */
const CABECALHO_FICHA_REALISTA = [
  'Ingrediente',
  'Quantidade Utilizada',
  'Unidade',
  'Custo Unitário',
  'Custo Total',
];

function workbookParaItensLocal(wb: XLSX.WorkBook, nomeArquivo: string): ItemImportacao[] {
  // Replica o caminho crítico: planilhaDeAba → classificação → item
  const multiAba = (wb.SheetNames?.length ?? 0) > 1;
  const itens: ItemImportacao[] = [];
  for (const nomeAba of wb.SheetNames ?? []) {
    const planilha = planilhaDeAba(wb, nomeAba, multiAba ? `${nomeArquivo} · ${nomeAba}` : nomeArquivo);
    if (!planilha) continue;
    if (abaPareceCatalogoInsumos(planilha.cabecalhos)) {
      if (multiAba) continue;
    }
    if (!abaPareceTabelaFicha(planilha.cabecalhos)) {
      if (multiAba) continue; // ← este continue esvaziava o lote na regressão
    }
    itens.push({
      id: `item-${nomeAba}`,
      nomeArquivo,
      nomeAba: multiAba ? nomeAba : undefined,
      nomeProdutoSugerido: multiAba ? nomeAba : nomeAba,
      origem: multiAba ? 'aba' : 'arquivo',
      planilha,
    });
  }
  return itens;
}

describe('regressão: ficha com Custo Total não pode ser descartada', () => {
  it('cabeçalho homologado continua sendo ficha (não catálogo)', () => {
    expect(abaPareceCatalogoInsumos(CABECALHO_FICHA_REALISTA)).toBe(false);
    expect(abaPareceTabelaFicha(CABECALHO_FICHA_REALISTA)).toBe(true);
  });

  it('multi-aba com título + cabeçalho na linha 4 gera itens (não "sem dados")', () => {
    const wb = XLSX.utils.book_new();
    for (const nome of ['Bolo de Limão', 'Brownie']) {
      const sheet = XLSX.utils.aoa_to_sheet([
        [`Ficha Técnica — ${nome}`],
        [],
        [],
        CABECALHO_FICHA_REALISTA,
        ['Farinha', 200, 'g', 0.01, 2],
        ['Açúcar', 100, 'g', 0.02, 2],
      ]);
      XLSX.utils.book_append_sheet(wb, sheet, nome);
    }

    // Detector de cabeçalho ainda funciona
    const p = planilhaDeAba(wb, 'Bolo de Limão', 'planilha_fichas_tecnicas_reutilizacao.xlsx');
    expect(p).not.toBeNull();
    expect(p!.cabecalhos).toEqual(CABECALHO_FICHA_REALISTA);
    expect(p!.linhas.length).toBe(2);

    const itens = workbookParaItensLocal(wb, 'planilha_fichas_tecnicas_reutilizacao.xlsx');
    expect(itens.length).toBe(2);
    expect(deveUsarFluxoFichasLote(itens)).toBe(true);

    const { mapeamento } = sugerirMapeamentoLoteFichas(itens);
    const { cards } = construirFichasLote(itens, {
      mapeamento,
      produtos: [],
      insumos: [],
    });
    expect(cards.map((c) => c.nomeProduto).sort()).toEqual(['Bolo de Limão', 'Brownie'].sort());
  });
});
