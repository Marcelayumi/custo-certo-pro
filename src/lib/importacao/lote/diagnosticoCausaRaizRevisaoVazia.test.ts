/**
 * Diagnóstico: onde N fichas em itensLote viram 0 cards na revisão.
 * Compara multi-aba (planilha nova) vs Modelo Oficial (coluna Produto).
 * NÃO altera regras — só mede.
 */
import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { analisarEstruturaWorkbook } from '@/lib/importacao/lote/analisarEstruturaWorkbook';
import {
  construirFichasLote,
  sugerirMapeamentoLoteFichas,
} from '@/lib/importacao/lote/fichasLote';
import { extrairItensDeWorkbook } from '@/lib/importacao/lote/lerFontesImportacao';
import { CAMPOS_FICHA } from '@/lib/importacao/tipos/fichas';
import { colunaPorCampo } from '@/lib/importacao/mapeamentoColunas';

function workbookMultiAbaSemColunaProduto(): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([
      ['Cadastro'],
      ['Ingrediente', 'Unidade de Compra', 'Qtd. da Embalagem', 'Preço da Embalagem (R$)'],
      ['Farinha', 'kg', 5, '24,90'],
    ]),
    'Ingredientes',
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([
      ['Embalagens'],
      ['Item de Embalagem', 'Unidade de Compra', 'Qtd. por Pacote', 'Preço do Pacote'],
      ['Caixa', 'un', 50, '10,00'],
    ]),
    'Embalagens',
  );
  for (const nome of ['Bolo de Brigadeiro', 'Beijinho', 'Brigadeiro']) {
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([
        [nome.toUpperCase()],
        ['Rendimento', '12 unidades'],
        [],
        ['Ingredientes', 'Quantidade', 'Preço'],
        ['Farinha', 200, '1,00'],
        ['Açúcar', 100, '0,50'],
      ]),
      nome,
    );
  }
  return wb;
}

/** Estrutura do download oficial: uma aba com coluna Produto preenchida. */
function workbookModeloOficialComColunaProduto(): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([
      ['Nome', 'Preço', 'Quantidade', 'Unidade', 'Categoria'],
      ['Farinha de Trigo', 25, 5, 'kg', 'Ingrediente'],
    ]),
    'Ingredientes',
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([
      ['Produto', 'Ingrediente', 'Quantidade', 'Unidade'],
      ['Bolo de Cenoura', 'Farinha de Trigo', 400, 'g'],
      ['Bolo de Cenoura', 'Açúcar Refinado', 300, 'g'],
      ['Coxinha', 'Frango desfiado', 500, 'g'],
    ]),
    'Fichas Técnicas',
  );
  return wb;
}

describe('diagnóstico causa raiz: 0 cards na revisão', () => {
  it('multi-aba COM mapeamento sugerido → cards > 0 (caminho feliz)', () => {
    const r = extrairItensDeWorkbook(workbookMultiAbaSemColunaProduto(), 'nova.xlsx');
    const est = analisarEstruturaWorkbook({
      itensFicha: r.itens,
      catalogos: r.catalogosDetectados,
    });
    expect(est.itensFicha.length).toBe(3);
    expect(est.itensFicha.every((i) => i.nomeProdutoSugerido.trim())).toBe(true);

    const { mapeamento } = sugerirMapeamentoLoteFichas(est.itensFicha);
    const porCampo = colunaPorCampo(mapeamento);
    expect(porCampo[CAMPOS_FICHA.ingrediente]).toBeTruthy();

    const { cards, linhasOrfas } = construirFichasLote(est.itensFicha, {
      mapeamento,
      produtos: [],
      insumos: [],
    });
    expect(cards.length).toBe(3);
    expect(linhasOrfas.length).toBe(0);
  });

  it('multi-aba + mapeamento vazio → cards e descartes (nunca revisão vazia sem motivo)', () => {
    const r = extrairItensDeWorkbook(workbookMultiAbaSemColunaProduto(), 'nova.xlsx');
    const est = analisarEstruturaWorkbook({
      itensFicha: r.itens,
      catalogos: r.catalogosDetectados,
    });
    expect(est.itensFicha.length).toBe(3);

    const { cards, linhasOrfas, descartes } = construirFichasLote(est.itensFicha, {
      mapeamento: {},
      produtos: [],
      insumos: [],
    });

    // Itens existem; linhas não somem em silêncio — viram cards com pendência ou descarte registrado
    expect(est.itensFicha.length).toBeGreaterThan(0);
    expect(cards.length).toBeGreaterThan(0);
    expect(descartes?.length ?? 0).toBeGreaterThan(0);
    expect(
      descartes!.some((d) => d.motivoTecnico === 'ingrediente-nao-identificado'),
    ).toBe(true);
    // Órfãs podem existir, mas o ponto é: há rastreio + fichas visíveis
    expect(cards.length + linhasOrfas.length).toBeGreaterThan(0);
  });

  it('Modelo Oficial (coluna Produto) + mapeamento sugerido → cards > 0', () => {
    const r = extrairItensDeWorkbook(
      workbookModeloOficialComColunaProduto(),
      'modelo-oficial.xlsx',
    );
    const est = analisarEstruturaWorkbook({
      itensFicha: r.itens,
      catalogos: r.catalogosDetectados,
    });
    const { mapeamento } = sugerirMapeamentoLoteFichas(
      est.itensFicha.length > 0 ? est.itensFicha : r.itens,
    );
    const itens = est.itensFicha.length > 0 ? est.itensFicha : r.itens;
    const { cards } = construirFichasLote(itens, {
      mapeamento,
      produtos: [],
      insumos: [],
    });
    expect(cards.length).toBeGreaterThan(0);
    // Nome do produto veio da COLUNA Produto (não do nome da aba)
    expect(cards.some((c) => c.nomeProduto === 'Bolo de Cenoura')).toBe(true);
  });

  it('comparação: o que o Modelo Oficial tem e a multi-aba usa no lugar', () => {
    const multi = extrairItensDeWorkbook(workbookMultiAbaSemColunaProduto(), 'nova.xlsx');
    const oficial = extrairItensDeWorkbook(
      workbookModeloOficialComColunaProduto(),
      'modelo-oficial.xlsx',
    );
    const estMulti = analisarEstruturaWorkbook({
      itensFicha: multi.itens,
      catalogos: multi.catalogosDetectados,
    });
    const estOficial = analisarEstruturaWorkbook({
      itensFicha: oficial.itens,
      catalogos: oficial.catalogosDetectados,
    });

    const fichaMulti = estMulti.itensFicha[0]!;
    const fichaOficial =
      estOficial.itensFicha[0] ??
      oficial.itens.find((i) => i.planilha.cabecalhos.includes('Produto'))!;

    // Multi-aba: sem coluna Produto → nomeProdutoSugerido = nome da aba
    expect(fichaMulti.planilha.cabecalhos.some((c) => /produto/i.test(c))).toBe(false);
    expect(fichaMulti.nomeProdutoSugerido).toBeTruthy();

    // Oficial: tem coluna Produto nos dados
    expect(fichaOficial.planilha.cabecalhos.some((c) => /produto/i.test(c))).toBe(true);

    // Sem mapeamento de ingrediente: linhas preservadas como pendência (não somem)
    const { cards: cardsSemMap, descartes } = construirFichasLote(estMulti.itensFicha, {
      mapeamento: {},
      produtos: [],
      insumos: [],
    });
    expect(cardsSemMap.length).toBeGreaterThan(0);
    expect(descartes?.some((d) => d.motivoTecnico === 'ingrediente-nao-identificado')).toBe(
      true,
    );
  });
});
