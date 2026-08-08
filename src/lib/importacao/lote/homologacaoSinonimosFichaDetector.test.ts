import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { analisarEstruturaWorkbook } from '@/lib/importacao/lote/analisarEstruturaWorkbook';
import {
  abaPareceCandidatoCatalogoAmbiguo,
  abaPareceTabelaFicha,
  decidirRoteamentoFontesImportacao,
  extrairItensDeWorkbook,
} from '@/lib/importacao/lote/lerFontesImportacao';

/**
 * Homologação: alinhamento sinônimos detector ↔ heurística de ficha.
 * Corrige regressão "Ingredientes" (plural) → candidato ambíguo.
 */
describe('homologação: sinônimos de ficha alinhados ao detector', () => {
  it('Cenário 1: Ingredientes | Quantidade | Unidade → ficha válida', () => {
    const cab = ['Ingredientes', 'Quantidade', 'Unidade'];
    expect(abaPareceTabelaFicha(cab)).toBe(true);
    expect(abaPareceCandidatoCatalogoAmbiguo(cab)).toBe(false);
  });

  it('Cenário 2: Ingrediente | Quantidade | Unidade → ficha válida', () => {
    const cab = ['Ingrediente', 'Quantidade', 'Unidade'];
    expect(abaPareceTabelaFicha(cab)).toBe(true);
    expect(abaPareceCandidatoCatalogoAmbiguo(cab)).toBe(false);
  });

  it('Cenário 3: Ingredientes | Quantidade | Preço (Modelo Oficial) → ficha, NÃO ambíguo', () => {
    const cab = ['Ingredientes', 'Quantidade', 'Preço'];
    expect(abaPareceTabelaFicha(cab)).toBe(true);
    expect(abaPareceCandidatoCatalogoAmbiguo(cab)).toBe(false);
  });

  it('Cenário 4: Item | Valor → continua candidato ambíguo', () => {
    const cab = ['Item', 'Valor'];
    expect(abaPareceTabelaFicha(cab)).toBe(false);
    expect(abaPareceCandidatoCatalogoAmbiguo(cab)).toBe(true);
  });

  it('Cenário 5: Nome | Preço → continua candidato ambíguo', () => {
    const cab = ['Nome', 'Preço'];
    expect(abaPareceTabelaFicha(cab)).toBe(false);
    expect(abaPareceCandidatoCatalogoAmbiguo(cab)).toBe(true);
  });

  it('Cenário 6: arquivo completo → catálogo + fichas + roteamento misto', () => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([['Instruções'], ['Leia o modelo']]),
      'Instruções',
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([
        ['Cadastro de Ingredientes'],
        [
          'Código',
          'Ingrediente',
          'Unidade de Compra',
          'Qtd. da Embalagem',
          'Preço da Embalagem (R$)',
        ],
        ['I01', 'Leite Condensado', 'unidade', 1, '3,50'],
        ['I02', 'Chocolate', 'g', 1000, '40,00'],
      ]),
      'Cadastro de Ingredientes',
    );

    const fichas = [
      'Bolo de Brigadeiro',
      'Beijinho',
      'Brigadeiro Gourmet Nutella',
      'Trufa de Chocolate',
    ];
    for (const nome of fichas) {
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.aoa_to_sheet([
          [nome.toUpperCase()],
          ['Rendimento da Receita', '20 unidades'],
          [],
          // Cabeçalho no padrão do Modelo Oficial (plural + Preço)
          ['Ingredientes', 'Quantidade', 'Preço'],
          ['Leite Condensado', 2, '3,50'],
          ['Chocolate', 200, '8,00'],
        ]),
        nome,
      );
    }

    const r = extrairItensDeWorkbook(wb, 'modelo-oficial-homologacao.xlsx');
    expect(r.catalogosDetectados.length).toBeGreaterThan(0);
    expect(r.itens.map((i) => i.nomeAba).sort()).toEqual([...fichas].sort());

    const est = analisarEstruturaWorkbook({
      itensFicha: r.itens,
      catalogos: r.catalogosDetectados,
    });
    expect(est.contagens.fichas).toBe(fichas.length);
    expect(est.contagens.ingredientes).toBeGreaterThan(0);

    const roteamento = decidirRoteamentoFontesImportacao({
      itens: r.itens,
      mistoConfirmavel: est.mistoConfirmavel,
      mistoAmbiguo: est.mistoAmbiguo,
      qtdCatalogosUteis: est.catalogos.filter((c) => c.confianca !== 'baixa').length,
      qtdFichasReais: est.itensFicha.length,
    });
    expect(roteamento.tipo).toBe('misto-confirmavel');
  });

  it('só ingredientes continua unitario-catalogo', () => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([
        ['Cadastro de Ingredientes'],
        ['Ingrediente', 'Unidade de Compra', 'Qtd. da Embalagem', 'Preço da Embalagem (R$)'],
        ['Açúcar', 'g', 1000, '3,50'],
      ]),
      'Cadastro de Ingredientes',
    );
    const r = extrairItensDeWorkbook(wb, 'so-ing.xlsx');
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
    expect(est.contagens.fichas).toBe(0);
    expect(roteamento.tipo).toBe('unitario-catalogo');
  });
});
