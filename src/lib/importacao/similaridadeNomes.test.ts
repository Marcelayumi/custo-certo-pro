import { describe, expect, it } from 'vitest';

import {

  encontrarNomeSemelhante,

  saoNomesSemelhantes,

  similaridadeJaccardNomes,

} from '@/lib/importacao/similaridadeNomes';

import { payloadProdutoImportacaoFicha } from '@/lib/importacao/payloadProdutoFicha';

import {

  construirFichasLote,

  fichaLoteEstaPronta,

  sugerirMapeamentoLoteFichas,

} from '@/lib/importacao/lote/fichasLote';

import { planilhaDeAba } from '@/lib/importacao/lote/lerFontesImportacao';

import type { ItemImportacao } from '@/lib/importacao/lote/tiposLote';

import * as XLSX from 'xlsx';



describe('similaridadeNomes', () => {

  it('detecta Torta de Limão ≈ Torta Limão', () => {

    expect(saoNomesSemelhantes('Torta de Limão', 'Torta Limão')).toBe(true);

    expect(similaridadeJaccardNomes('Torta de Limão', 'Torta Limão')).toBe(1);

  });



  it('não marca nomes idênticos como semelhantes', () => {

    expect(saoNomesSemelhantes('Brownie', 'brownie')).toBe(false);

  });



  it('não marca produtos distintos', () => {

    expect(saoNomesSemelhantes('Bolo de Chocolate', 'Bolo de Cenoura')).toBe(false);

  });



  it('encontra o melhor candidato semelhante', () => {

    const ref = encontrarNomeSemelhante('Torta Limão', [

      { id: '1', nome: 'Torta de Limão' },

      { id: '2', nome: 'Brownie' },

    ]);

    expect(ref?.id).toBe('1');

  });

});



describe('payloadProdutoImportacaoFicha', () => {

  it('cria produção própria com categoria Outros (null)', () => {

    const p = payloadProdutoImportacaoFicha('Torta de Limão');

    expect(p.tipo).toBe('unitario');

    expect(p.categoria).toBeNull();

    expect(p.nome).toBe('Torta de Limão');

  });

});



describe('produto semelhante na revisão de fichas', () => {

  function itemSimples(produto: string): ItemImportacao {

    const wb = XLSX.utils.book_new();

    const sheet = XLSX.utils.aoa_to_sheet([

      ['Produto', 'Ingrediente', 'Quantidade', 'Unidade'],

      [produto, 'Farinha', 100, 'g'],

    ]);

    XLSX.utils.book_append_sheet(wb, sheet, 'Dados');

    return {

      id: '1',

      nomeArquivo: 't.xlsx',

      nomeProdutoSugerido: '',

      origem: 'arquivo',

      planilha: planilhaDeAba(wb, 'Dados', 't.xlsx')!,

    };

  }



  it('marca pendência e não fica pronta quando há produto semelhante', () => {

    const item = itemSimples('Torta Limão');

    const { mapeamento } = sugerirMapeamentoLoteFichas([item]);

    const { cards } = construirFichasLote([item], {

      mapeamento,

      produtos: [{ id: 'p1', nome: 'Torta de Limão' }],

      insumos: [{ id: 'i1', nome: 'Farinha' }],

    });



    expect(cards).toHaveLength(1);

    expect(cards[0].produtoEncontrado).toBe(false);

    expect(cards[0].produtoSemelhante?.nome).toBe('Torta de Limão');

    expect(cards[0].pendencias.some((p) => p.tipo === 'produto-semelhante')).toBe(true);

    expect(fichaLoteEstaPronta(cards[0])).toBe(false);

  });



  it('marca produto para criar quando não há produto nem semelhante (ainda não fica pronta)', () => {

    const item = itemSimples('Cupcake Novo');

    const { mapeamento } = sugerirMapeamentoLoteFichas([item]);

    const { cards } = construirFichasLote([item], {

      mapeamento,

      produtos: [],

      insumos: [{ id: 'i1', nome: 'Farinha' }],

    });



    expect(cards[0].decisaoProdutoAusente).toBe('criar');

    expect(cards[0].produtoSemelhante).toBeUndefined();

    // Produto ainda não existe no cadastro — fica pendente até Preparar/criar
    expect(fichaLoteEstaPronta(cards[0])).toBe(false);

  });



  it('usa produto existente em match exato', () => {

    const item = itemSimples('Torta de Limão');

    const { mapeamento } = sugerirMapeamentoLoteFichas([item]);

    const { cards } = construirFichasLote([item], {

      mapeamento,

      produtos: [{ id: 'p1', nome: 'Torta de Limão' }],

      insumos: [{ id: 'i1', nome: 'Farinha' }],

    });



    expect(cards[0].produtoEncontrado).toBe(true);

    expect(cards[0].produtoIdExistente).toBe('p1');

    expect(fichaLoteEstaPronta(cards[0])).toBe(true);

  });

});


