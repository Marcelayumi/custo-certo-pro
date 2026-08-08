import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { analisarEstruturaWorkbook } from '@/lib/importacao/lote/analisarEstruturaWorkbook';
import {
  decidirRoteamentoFontesImportacao,
  deveUsarFluxoFichasLote,
  extrairItensDeWorkbook,
} from '@/lib/importacao/lote/lerFontesImportacao';

const CAB_ING = [
  'Código',
  'Ingrediente',
  'Unidade de Compra',
  'Qtd. da Embalagem',
  'Preço da Embalagem (R$)',
  'Custo por Unidade (R$)',
];

const CAB_FICHA = [
  'Ingrediente',
  'Quantidade Utilizada',
  'Unidade',
  'Custo Unitário',
  'Custo Total',
];

function wbCompleto(): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([['Instruções'], ['Use as abas de fichas']]),
    'Instruções',
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([
      ['Cadastro de Ingredientes'],
      CAB_ING,
      ['I01', 'Farinha', 'g', 1000, '4,50', '0,0045'],
      ['I02', 'Açúcar', 'g', 1000, '3,50', '0,0035'],
    ]),
    'Cadastro de Ingredientes',
  );
  for (const nome of ['Bolo de Cenoura', 'Brigadeiro', 'Cookie']) {
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([
        [nome.toUpperCase()],
        ['Rendimento', '12 unidades'],
        [],
        CAB_FICHA,
        ['Farinha', 200, 'g', 0.01, 2],
        ['Açúcar', 100, 'g', 0.02, 2],
      ]),
      nome,
    );
  }
  return wb;
}

describe('regressão: catálogo não pode engolir fichas multiaba', () => {
  it('extrai catálogo E todas as fichas (não só ingredientes)', () => {
    const r = extrairItensDeWorkbook(wbCompleto(), 'modelo-completo.xlsx');
    expect(r.catalogosDetectados.length).toBeGreaterThan(0);
    expect(r.itens.length).toBe(3);
    expect(r.itens.map((i) => i.nomeAba).sort()).toEqual(
      ['Bolo de Cenoura', 'Brigadeiro', 'Cookie'].sort(),
    );
  });

  it('estrutura mista: base + fichas confirmável', () => {
    const r = extrairItensDeWorkbook(wbCompleto(), 'modelo-completo.xlsx');
    const est = analisarEstruturaWorkbook({
      itensFicha: r.itens,
      catalogos: r.catalogosDetectados,
    });
    expect(est.mistoConfirmavel).toBe(true);
    expect(est.contagens.fichas).toBe(3);
    expect(est.contagens.ingredientes).toBeGreaterThan(0);
  });

  it('roteamento: não deve cair no fluxo unitário só de catálogo', () => {
    const r = extrairItensDeWorkbook(wbCompleto(), 'modelo-completo.xlsx');
    const est = analisarEstruturaWorkbook({
      itensFicha: r.itens,
      catalogos: r.catalogosDetectados,
    });
    const roteamento = decidirRoteamentoFontesImportacao({
      itens: r.itens,
      mistoConfirmavel: est.mistoConfirmavel,
      mistoAmbiguo: est.mistoAmbiguo,
      qtdCatalogosUteis: est.catalogos.filter((c) => c.confianca !== 'baixa').length,
      qtdFichasReais: est.itensFicha.length,
    });
    expect(roteamento.tipo).toBe('misto-confirmavel');
    expect(roteamento.tipo).not.toBe('unitario-catalogo');
  });
});
