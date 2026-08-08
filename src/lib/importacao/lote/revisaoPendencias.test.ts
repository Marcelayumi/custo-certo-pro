import { describe, expect, it, vi } from 'vitest';
import * as XLSX from 'xlsx';
import {
  abaPareceCatalogoInsumos,
  abaPareceTabelaFicha,
  deveUsarFluxoFichasLote,
  planilhaDeAba,
} from '@/lib/importacao/lote/lerFontesImportacao';
import {
  aplicarAcaoLoteFichas,
  construirFichasLote,
  contagemFichasLote,
  decidirInsumoAusente,
  fichaLoteEstaPronta,
  fichaLotePodePreparar,
  recalcularStatusFicha,
  sugerirMapeamentoLoteFichas,
} from '@/lib/importacao/lote/fichasLote';
import { prepararImportacaoFichasLote } from '@/lib/importacao/lote/prepararFichasLote';
import type { FichaLoteCard, ItemImportacao } from '@/lib/importacao/lote/tiposLote';
import type { MapeamentoColunas } from '@/lib/importacao/tiposImportacao';
import { normalizarTexto } from '@/lib/importacao/texto';

function simularCadastroCompraInsumosAusentes(
  cards: FichaLoteCard[],
  mapeamento: MapeamentoColunas,
): FichaLoteCard[] {
  let i = 0;
  return cards.map((card) => {
    const decisoesInsumos = { ...card.decisoesInsumos };
    for (const linha of card.linhas) {
      if (!linha.insumoAusenteNome) continue;
      const chave = normalizarTexto(linha.insumoAusenteNome);
      const dec = decisoesInsumos[chave];
      if (dec?.decisao === 'ignorar') continue;
      if (dec?.decisao === 'selecionar' && dec.insumoSelecionadoId) continue;
      decisoesInsumos[chave] = {
        decisao: 'selecionar',
        insumoSelecionadoId: `i-compra-${++i}`,
      };
    }
    return recalcularStatusFicha({ ...card, decisoesInsumos }, mapeamento);
  });
}

async function prepararCardsComMock(cards: FichaLoteCard[], mapeamento: MapeamentoColunas) {
  let p = 0;
  const comCompra = simularCadastroCompraInsumosAusentes(cards, mapeamento);
  return prepararImportacaoFichasLote({
    cards: comCompra,
    mapeamento,
    persistencia: {
      criarProduto: async (input) => ({ id: `p-${++p}`, nome: input.nome }),
      criarInsumo: async (input) => {
        throw new Error(`criarInsumo não deve inventar compra a partir da ficha (${input.nome})`);
      },
      salvarFicha: vi.fn(),
    },
  });
}

function itemDePlanilha(
  linhas: (string | number)[][],
  opts?: { nomeAba?: string; nomeProdutoSugerido?: string },
): ItemImportacao {
  const nomeAba = opts?.nomeAba ?? 'Dados';
  const wb = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet(linhas);
  XLSX.utils.book_append_sheet(wb, sheet, nomeAba);
  const planilha = planilhaDeAba(wb, nomeAba, 'teste.xlsx')!;
  const temProduto = planilha.cabecalhos.some((c) => /produto/i.test(c));
  return {
    id: `item-${nomeAba}`,
    nomeArquivo: 'teste.xlsx',
    nomeAba: opts?.nomeAba,
    nomeProdutoSugerido:
      opts?.nomeProdutoSugerido ?? (!temProduto && opts?.nomeAba ? opts.nomeAba : ''),
    origem: opts?.nomeAba ? 'aba' : 'arquivo',
    planilha,
  };
}

describe('roteamento catálogo de insumos vs fichas', () => {
  it('reconhece planilha de ingredientes pelo preço e não força fluxo de fichas', () => {
    const cabecalhos = ['Nome', 'Preço', 'Quantidade', 'Unidade'];
    expect(abaPareceCatalogoInsumos(cabecalhos)).toBe(true);
    expect(abaPareceTabelaFicha(cabecalhos)).toBe(false);

    const item = itemDePlanilha([
      cabecalhos,
      ['Farinha', 10, 1000, 'g'],
      ['Açúcar', 5, 1000, 'g'],
    ]);
    // Sem coluna de ficha típica — fluxo unitário de insumos
    expect(deveUsarFluxoFichasLote([item])).toBe(false);
  });

  it('não confunde custo unitário de ficha com preço de catálogo', () => {
    expect(
      abaPareceCatalogoInsumos([
        'Ingrediente',
        'Quantidade Utilizada',
        'Unidade',
        'Custo Unitário',
      ]),
    ).toBe(false);
    expect(
      abaPareceTabelaFicha(['Ingrediente', 'Quantidade Utilizada', 'Unidade', 'Custo Unitário']),
    ).toBe(true);
  });
});

describe('revisão: reutilizar existentes e criar ausentes', () => {
  it('decide reutilizar semelhante e criar apenas os inexistentes', () => {
    expect(
      decidirInsumoAusente('Farinha de trigo', [{ id: '1', nome: 'Farinha' }]).decisao,
    ).toBe('selecionar');
    expect(decidirInsumoAusente('Açúcar', [{ id: '2', nome: 'Açúcar' }]).decisao).toBe(
      'selecionar',
    );
    expect(
      decidirInsumoAusente('Cacau Alcalino', [
        { id: '1', nome: 'Farinha' },
        { id: '2', nome: 'Açúcar' },
      ]).decisao,
    ).toBe('criar');
  });

  it('ação em lote marca decisões; Preparar importação deixa o card pronto', async () => {
    const item = itemDePlanilha(
      [
        ['Ingrediente', 'Quantidade', 'Unidade'],
        ['Farinha de trigo', 200, 'g'],
        ['Açúcar', 100, 'g'],
        ['Cacau Alcalino', 50, 'g'],
        ['Glucose de Milho', 30, 'g'],
      ],
      { nomeAba: 'Brownie', nomeProdutoSugerido: 'Brownie' },
    );

    const { mapeamento } = sugerirMapeamentoLoteFichas([item]);
    const insumos = [
      { id: 'i-farinha', nome: 'Farinha' },
      { id: 'i-acucar', nome: 'Açúcar' },
    ];
    const { cards } = construirFichasLote([item], {
      mapeamento,
      produtos: [],
      insumos,
    });

    expect(cards).toHaveLength(1);

    const resolvido = aplicarAcaoLoteFichas(
      cards,
      { tipo: 'criar-todos-insumos' },
      mapeamento,
      insumos,
    );

    const dec = resolvido[0].decisoesInsumos;
    expect(dec['farinha de trigo']?.decisao).toBe('selecionar');
    expect(dec['farinha de trigo']?.insumoSelecionadoId).toBe('i-farinha');
    expect(dec['cacau alcalino']?.decisao).toBe('criar');
    expect(dec['glucose de milho']?.decisao).toBe('criar');

    // Decisões sozinhas NÃO deixam pronta — novos exigem dados de compra (modal)
    expect(resolvido[0].status).toBe('pendente');
    expect(fichaLoteEstaPronta(resolvido[0])).toBe(false);
    // Pode preparar o produto nas linhas já vinculadas; ingredientes novos seguem pendentes
    expect(fichaLotePodePreparar(resolvido[0], mapeamento)).toBe(true);

    const { cards: preparados } = await prepararCardsComMock(resolvido, mapeamento);
    expect(fichaLoteEstaPronta(preparados[0])).toBe(true);
    expect(contagemFichasLote(preparados).prontas).toBe(1);
  });
});
