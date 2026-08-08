import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import {
  abaPareceCatalogoEmbalagens,
  abaPareceCatalogoInsumos,
  abaPareceQualquerCatalogo,
  abaPareceTabelaFicha,
  deveUsarFluxoFichasLote,
  extrairItensDeWorkbook,
  mensagemPlanilhaSemDadosReconhecidos,
  planilhaDeMatriz,
} from '@/lib/importacao/lote/lerFontesImportacao';
import { detectarIndiceCabecalho, pontuarLinhaComoCabecalho } from '@/lib/importacao/detectarCabecalho';
import { detectarRegioesTabelaNaMatriz } from '@/lib/importacao/lote/detectarRegioesTabela';

/** Cabeçalhos reais do Modelo3 CódigoInsumos (homologação). */
const CABECALHOS_MODELO3 = [
  'Código',
  'Ingrediente',
  'Unidade de Compra',
  'Qtd. da Embalagem',
  'Preço da Embalagem (R$)',
  'Custo por Unidade (R$)',
];

function matrizModelo3(): unknown[][] {
  return [
    ['Cadastro de Ingredientes'],
    CABECALHOS_MODELO3,
    ['I01', 'Ovo', 'unidade', 30, 'R$ 20,00', 'R$ 0,6667'],
    ['I02', 'Açúcar Refinado', 'g', 1000, 'R$ 3,50', 'R$ 0,0035'],
    ['I03', 'Farinha de Trigo', 'g', 1000, 'R$ 4,50', 'R$ 0,0045'],
  ];
}

describe('homologação: Modelo3 só ingredientes', () => {
  it('classifica cabeçalhos como catálogo de insumos (não ficha nem embalagens)', () => {
    expect(abaPareceCatalogoInsumos(CABECALHOS_MODELO3)).toBe(true);
    expect(abaPareceCatalogoEmbalagens(CABECALHOS_MODELO3)).toBe(false);
    expect(abaPareceTabelaFicha(CABECALHOS_MODELO3)).toBe(false);
    expect(abaPareceQualquerCatalogo(CABECALHOS_MODELO3)).toBe(true);
  });

  it('detecta cabeçalho abaixo do título mesclado', () => {
    const matriz = matrizModelo3();
    expect(pontuarLinhaComoCabecalho(['Cadastro de Ingredientes'])).toBe(0);
    expect(pontuarLinhaComoCabecalho(CABECALHOS_MODELO3)).toBeGreaterThan(0);
    expect(detectarIndiceCabecalho(matriz).indiceCabecalho).toBe(1);
  });

  it('planilhaDeMatriz extrai linhas de dados', () => {
    const p = planilhaDeMatriz(matrizModelo3(), 'Teste_Importacao_Modelo3_CodigoInsumos.xlsx');
    expect(p).not.toBeNull();
    expect(p!.cabecalhos).toEqual(CABECALHOS_MODELO3);
    expect(p!.linhas.length).toBe(3);
  });

  it('não fragmenta em múltiplas regiões', () => {
    expect(detectarRegioesTabelaNaMatriz(matrizModelo3()).length).toBe(0);
  });

  it('arquivo só com ingredientes gera itens (não "Não encontramos dados")', () => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet(matrizModelo3()),
      'Cadastro de Ingredientes',
    );
    const r = extrairItensDeWorkbook(wb, 'Teste_Importacao_Modelo3_CodigoInsumos (3).xlsx');
    expect(r.itens.length).toBeGreaterThan(0);
    expect(r.catalogosDetectados.length).toBeGreaterThan(0);
    expect(deveUsarFluxoFichasLote(r.itens)).toBe(false);
  });

  it('com aba auxiliar + catálogo, promove catálogo a item', () => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([['Instruções'], ['Leia o manual']]),
      'Instruções',
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet(matrizModelo3()),
      'Cadastro de Ingredientes',
    );
    const r = extrairItensDeWorkbook(wb, 'Teste_Importacao_Modelo3_CodigoInsumos (3).xlsx');
    expect(r.itens.length).toBeGreaterThan(0);
    expect(r.catalogosDetectados.some((c) => /ingrediente/i.test(c.cabecalhos.join(' ')))).toBe(
      true,
    );
    expect(deveUsarFluxoFichasLote(r.itens)).toBe(false);
  });

  it('só ingredientes não entra como planilha mista (base+fichas)', async () => {
    const { analisarEstruturaWorkbook } = await import(
      '@/lib/importacao/lote/analisarEstruturaWorkbook'
    );
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet(matrizModelo3()),
      'Cadastro de Ingredientes',
    );
    const r = extrairItensDeWorkbook(wb, 'modelo3.xlsx');
    const estrutura = analisarEstruturaWorkbook({
      itensFicha: r.itens,
      catalogos: r.catalogosDetectados,
    });
    expect(estrutura.mistoConfirmavel).toBe(false);
    expect(estrutura.contagens.fichas).toBe(0);
    expect(estrutura.contagens.ingredientes).toBeGreaterThan(0);
  });

  it('mensagem orientativa substitui "Não encontramos dados" genérico', () => {
    const msg = mensagemPlanilhaSemDadosReconhecidos('arquivo.xlsx');
    expect(msg).toMatch(/tabela compatível/i);
    expect(msg).toMatch(/Ingrediente/);
    expect(msg).toMatch(/Modelo Oficial/i);
    expect(msg).not.toMatch(/^Não encontramos dados em/i);
  });
});
