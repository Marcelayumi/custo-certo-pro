/**
 * Auditoria: 10 fichas detectadas → quantos cards na revisão?
 * NÃO altera regras — só mede o pipeline pós-classificação.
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

function workbook12Abas(cabFicha: string[]): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([
      ['Cadastro'],
      [
        'Ingrediente',
        'Unidade de Compra',
        'Qtd. da Embalagem',
        'Preço da Embalagem (R$)',
      ],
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
  const fichas = [
    'Bolo de Brigadeiro',
    'Beijinho',
    'Brigadeiro',
    'Trufa',
    'Cupcake',
    'Torta',
    'Pudim',
    'Brownie',
    'Cookie',
    'Mousse',
  ];
  for (const nome of fichas) {
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([
        [nome.toUpperCase()],
        ['Rendimento', '12 unidades'],
        [],
        cabFicha,
        ['Farinha', 200, 'g', '1,00'],
        ['Açúcar', 100, 'g', '0,50'],
      ]),
      nome,
    );
  }
  return wb;
}

describe('auditoria pipeline: 10 fichas → cards revisão', () => {
  it('Modelo Oficial plural Ingredientes|Quantidade|Preço → 10 cards', () => {
    const wb = workbook12Abas(['Ingredientes', 'Quantidade', 'Preço']);
    const r = extrairItensDeWorkbook(wb, 'auditoria.xlsx');
    const est = analisarEstruturaWorkbook({
      itensFicha: r.itens,
      catalogos: r.catalogosDetectados,
    });
    expect(est.itensFicha).toHaveLength(10);
    expect(est.itensFicha.every((i) => i.nomeProdutoSugerido.trim())).toBe(true);

    const { mapeamento } = sugerirMapeamentoLoteFichas(est.itensFicha);
    const porCampo = colunaPorCampo(mapeamento);
    // eslint-disable-next-line no-console
    console.log('[AUDITORIA]', {
      nomeProdutoSugerido: est.itensFicha.map((i) => i.nomeProdutoSugerido),
      mapeamento,
      colIngrediente: porCampo[CAMPOS_FICHA.ingrediente],
      colProduto: porCampo[CAMPOS_FICHA.produto],
      colQtd: porCampo[CAMPOS_FICHA.quantidade],
      colUnd: porCampo[CAMPOS_FICHA.unidade],
    });

    const { cards, linhasOrfas } = construirFichasLote(est.itensFicha, {
      mapeamento,
      produtos: [],
      insumos: [],
    });
    // eslint-disable-next-line no-console
    console.log('[AUDITORIA] cards', cards.length, 'orfas', linhasOrfas.length);
    expect(cards).toHaveLength(10);
  });

  it('Ingrediente|Quantidade|Unidade → 10 cards', () => {
    const wb = workbook12Abas(['Ingrediente', 'Quantidade', 'Unidade']);
    const r = extrairItensDeWorkbook(wb, 'auditoria2.xlsx');
    const est = analisarEstruturaWorkbook({
      itensFicha: r.itens,
      catalogos: r.catalogosDetectados,
    });
    const { mapeamento } = sugerirMapeamentoLoteFichas(est.itensFicha);
    const { cards } = construirFichasLote(est.itensFicha, {
      mapeamento,
      produtos: [],
      insumos: [],
    });
    expect(cards).toHaveLength(10);
  });

  it('mapeamento vazio → cards + descartes registrados (nunca silencioso)', () => {
    const wb = workbook12Abas(['Ingredientes', 'Quantidade', 'Preço']);
    const r = extrairItensDeWorkbook(wb, 'auditoria3.xlsx');
    const est = analisarEstruturaWorkbook({
      itensFicha: r.itens,
      catalogos: r.catalogosDetectados,
    });
    expect(est.itensFicha).toHaveLength(10);
    expect(est.itensFicha.every((i) => i.nomeProdutoSugerido.trim())).toBe(true);

    const { cards, linhasOrfas, descartes } = construirFichasLote(est.itensFicha, {
      mapeamento: {},
      produtos: [],
      insumos: [],
    });
    // eslint-disable-next-line no-console
    console.log('[AUDITORIA mapeamento vazio]', {
      cards: cards.length,
      orfas: linhasOrfas.length,
      descartes: descartes?.length ?? 0,
      itensAindaExistem: est.itensFicha.length,
    });
    // Nova regra: itens=10 → cards > 0 e todo descarte rastreado
    expect(est.itensFicha).toHaveLength(10);
    expect(cards.length).toBeGreaterThan(0);
    expect(descartes?.length ?? 0).toBeGreaterThan(0);
    expect(
      descartes!.every(
        (d) => Boolean(d.motivoTecnico) && Boolean(d.mensagemAmigavel) && Boolean(d.cta),
      ),
    ).toBe(true);
  });
});
