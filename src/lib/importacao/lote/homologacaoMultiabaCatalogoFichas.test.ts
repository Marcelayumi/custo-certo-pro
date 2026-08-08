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

const CAB_EMB = ['Item de Embalagem', 'Unidade de Compra', 'Qtd. por Pacote', 'Preço do Pacote'];

const CAB_PROD = ['Produto', 'Categoria', 'Rendimento'];

function sheet(aoa: unknown[][]): XLSX.WorkSheet {
  return XLSX.utils.aoa_to_sheet(aoa);
}

function matrizIngredientes(): unknown[][] {
  return [
    ['Cadastro de Ingredientes'],
    CAB_ING,
    ['I01', 'Farinha', 'g', 1000, '4,50', '0,0045'],
    ['I02', 'Açúcar', 'g', 1000, '3,50', '0,0035'],
  ];
}

function matrizFicha(nome: string): unknown[][] {
  return [
    [nome.toUpperCase()],
    ['Rendimento', '12 unidades'],
    [],
    CAB_FICHA,
    ['Farinha', 200, 'g', 0.01, 2],
    ['Açúcar', 100, 'g', 0.02, 2],
  ];
}

function roteamentoDe(wb: XLSX.WorkBook, nome = 'modelo.xlsx') {
  const r = extrairItensDeWorkbook(wb, nome);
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
  return { r, est, roteamento };
}

describe('homologação multiaba — catálogo não interrompe fichas', () => {
  it('Cenário 1: somente Cadastro de Ingredientes → unitario-catalogo', () => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet(matrizIngredientes()), 'Cadastro de Ingredientes');
    const { r, est, roteamento } = roteamentoDe(wb);
    expect(r.catalogosDetectados.length).toBeGreaterThan(0);
    expect(est.contagens.fichas).toBe(0);
    expect(roteamento.tipo).toBe('unitario-catalogo');
  });

  it('Cenário 2: Instruções + Cadastro → unitario-catalogo', () => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      sheet([['Instruções'], ['Leia antes']]),
      'Instruções',
    );
    XLSX.utils.book_append_sheet(wb, sheet(matrizIngredientes()), 'Cadastro de Ingredientes');
    const { r, roteamento } = roteamentoDe(wb);
    expect(r.itens.length).toBeGreaterThan(0);
    expect(roteamento.tipo).toBe('unitario-catalogo');
  });

  it('Cenário 3: Cadastro + 1 ficha → misto (não engole ficha)', () => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet(matrizIngredientes()), 'Cadastro de Ingredientes');
    XLSX.utils.book_append_sheet(wb, sheet(matrizFicha('Bolo')), 'Bolo');
    const { r, est, roteamento } = roteamentoDe(wb);
    expect(r.catalogosDetectados.length).toBeGreaterThan(0);
    expect(est.contagens.fichas).toBe(1);
    expect(roteamento.tipo).toBe('misto-confirmavel');
  });

  it('Cenário 4: Cadastro + várias fichas → misto com todas as fichas', () => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      sheet([['Instruções'], ['Manual']]),
      'Instruções',
    );
    XLSX.utils.book_append_sheet(wb, sheet(matrizIngredientes()), 'Cadastro de Ingredientes');
    for (const nome of ['Bolo de Cenoura', 'Brigadeiro', 'Cookie']) {
      XLSX.utils.book_append_sheet(wb, sheet(matrizFicha(nome)), nome);
    }
    const { r, est, roteamento } = roteamentoDe(wb);
    expect(r.itens.map((i) => i.nomeAba).sort()).toEqual(
      ['Bolo de Cenoura', 'Brigadeiro', 'Cookie'].sort(),
    );
    expect(est.contagens.fichas).toBe(3);
    expect(est.contagens.ingredientes).toBeGreaterThan(0);
    expect(roteamento.tipo).toBe('misto-confirmavel');
    // Unitário-só-catálogo fica proibido
    expect(roteamento.tipo).not.toBe('unitario-catalogo');
  });

  it('Cenário 5: Cadastro + Fichas + Produtos + Embalagens → importa tudo detectável', () => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet(matrizIngredientes()), 'Cadastro de Ingredientes');
    XLSX.utils.book_append_sheet(
      wb,
      sheet([
        ['Base de Embalagens'],
        CAB_EMB,
        ['Forminha', 'pacote', 100, '12,00'],
        ['Caixa', 'un', 1, '4,20'],
      ]),
      'Base de Embalagens',
    );
    XLSX.utils.book_append_sheet(
      wb,
      sheet([
        ['Produtos'],
        CAB_PROD,
        ['Bolo', 'Doce', 12],
        ['Brigadeiro', 'Doce', 50],
      ]),
      'Produtos',
    );
    XLSX.utils.book_append_sheet(wb, sheet(matrizFicha('Bolo')), 'Bolo');
    XLSX.utils.book_append_sheet(wb, sheet(matrizFicha('Brigadeiro')), 'Brigadeiro');

    const { r, est, roteamento } = roteamentoDe(wb, 'modelo-oficial.xlsx');
    expect(r.catalogosDetectados.length).toBeGreaterThanOrEqual(1);
    expect(est.contagens.fichas).toBe(2);
    expect(est.contagens.ingredientes + est.contagens.embalagens).toBeGreaterThan(0);
    expect(roteamento.tipo).toBe('misto-confirmavel');
  });

  it('Cenário 6: workbook completo — nenhuma ficha válida descartada', () => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet([['Leia-me'], ['Texto']]), 'Instruções');
    XLSX.utils.book_append_sheet(wb, sheet(matrizIngredientes()), 'Cadastro de Ingredientes');
    XLSX.utils.book_append_sheet(
      wb,
      sheet([['Base'], CAB_EMB, ['Fita', 'rolo', 10, '6,00']]),
      'Embalagens',
    );
    const fichas = ['Bem-Casado', 'Bolo de Limão', 'Brownie', 'Pudim'];
    for (const nome of fichas) {
      XLSX.utils.book_append_sheet(wb, sheet(matrizFicha(nome)), nome);
    }
    const { r, est, roteamento } = roteamentoDe(wb, 'modelo-oficial-completo.xlsx');
    expect(r.itens.length).toBe(fichas.length);
    expect(est.itensFicha.map((i) => i.nomeAba).sort()).toEqual([...fichas].sort());
    expect(roteamento.tipo).toBe('misto-confirmavel');
    expect(deveUsarFluxoFichasLote(r.itens)).toBe(true);
  });

  it('regressão: presença de catálogo nos itens não bloqueia lote de fichas', () => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet(matrizIngredientes()), 'Cadastro de Ingredientes');
    XLSX.utils.book_append_sheet(wb, sheet(matrizFicha('Bolo')), 'Bolo');
    XLSX.utils.book_append_sheet(wb, sheet(matrizFicha('Cookie')), 'Cookie');
    const { r } = roteamentoDe(wb);
    // Simula pacote híbrido (catálogo promovido + fichas)
    const hibrido = [
      ...r.catalogosDetectados
        .filter((c) => c.planilha)
        .map((c, idx) => ({
          id: `cat-${idx}`,
          nomeArquivo: c.nomeArquivo,
          nomeAba: c.nomeAba,
          nomeProdutoSugerido: '',
          origem: 'aba' as const,
          planilha: c.planilha!,
        })),
      ...r.itens,
    ];
    expect(deveUsarFluxoFichasLote(hibrido)).toBe(true);
  });
});
