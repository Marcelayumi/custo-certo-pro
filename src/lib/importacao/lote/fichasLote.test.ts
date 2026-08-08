import { describe, expect, it, vi } from 'vitest';

import * as XLSX from 'xlsx';

import {

  detectarIndiceCabecalho,

  pontuarLinhaComoCabecalho,

} from '@/lib/importacao/detectarCabecalho';

import {

  abaAuxiliarIgnorada,

  abaPareceTabelaFicha,

  planilhaDeAba,

  deveUsarFluxoFichasLote,

} from '@/lib/importacao/lote/lerFontesImportacao';

import {

  aplicarAcaoLoteFichas,

  construirFichasLote,

  contagemFichasLote,

  fichaLoteEstaPronta,

  fichaLotePodePreparar,

  sugerirMapeamentoLoteFichas,

} from '@/lib/importacao/lote/fichasLote';

import { prepararImportacaoFichasLote } from '@/lib/importacao/lote/prepararFichasLote';

import type { FichaLoteCard, ItemImportacao } from '@/lib/importacao/lote/tiposLote';

import type { MapeamentoColunas } from '@/lib/importacao/tiposImportacao';

import { CAMPOS_FICHA } from '@/lib/importacao/tipos/fichas';

import { recalcularStatusFicha } from '@/lib/importacao/lote/fichasLote';

import { normalizarTexto } from '@/lib/importacao/texto';

/** Simula o modal "dados de compra": cria vínculo sem usar quantidade da receita. */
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
        throw new Error(
          `criarInsumo não deve ser chamado no Preparar com dados da ficha (recebido: ${input.nome})`,
        );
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

  const temProduto = planilha.cabecalhos.some((c) =>

    /produto/i.test(c),

  );

  return {

    id: `item-${nomeAba}`,

    nomeArquivo: 'teste.xlsx',

    nomeAba: opts?.nomeAba,

    nomeProdutoSugerido:

      opts?.nomeProdutoSugerido ??

      (!temProduto && opts?.nomeAba ? opts.nomeAba : ''),

    origem: opts?.nomeAba ? 'aba' : 'arquivo',

    planilha,

  };

}



function gerarPlanilha100Produtos(): ItemImportacao {

  const cabecalho = ['Produto', 'Ingrediente', 'Quantidade', 'Unidade'];

  const linhas: (string | number)[][] = [cabecalho];

  const ingredientes = ['Farinha', 'Açúcar', 'Ovo', 'Leite', 'Manteiga'];



  for (let p = 1; p <= 100; p += 1) {

    const produto = `Produto ${p}`;

    for (const ing of ingredientes) {

      linhas.push([produto, ing, 100, 'g']);

    }

  }



  return itemDePlanilha(linhas);

}



describe('detecção de cabeçalho', () => {

  it('ignora título e observação e acha o cabeçalho verdadeiro', () => {

    const matriz = [

      ['Tabela de Ingredientes e Insumos'],

      ['Observação: valores aproximados'],

      [],

      ['Ingrediente', 'Quantidade Utilizada', 'Unidade', 'Custo Unitário', 'Custo Total'],

      ['Farinha', '200', 'g', '0.01', '2'],

    ];

    const det = detectarIndiceCabecalho(matriz);

    expect(det.indiceCabecalho).toBe(3);

    expect(det.score).toBeGreaterThan(0);

  });



  it('não pontua título longo como cabeçalho', () => {

    expect(pontuarLinhaComoCabecalho(['Tabela de Ingredientes e Insumos'])).toBe(0);

  });



  it('planilhaDeAba lê dados após título', () => {

    const wb = XLSX.utils.book_new();

    const sheet = XLSX.utils.aoa_to_sheet([

      ['Tabela de Ingredientes e Insumos'],

      ['Observação da ficha'],

      [],

      ['Ingrediente', 'Quantidade Utilizada', 'Unidade', 'Custo Unitário', 'Custo Total'],

      ['Chocolate', '300', 'g', '0.05', '15'],

      ['Manteiga', '150', 'g', '0.03', '4.5'],

      ['Açúcar', '200', 'g', '0.01', '2'],

    ]);

    XLSX.utils.book_append_sheet(wb, sheet, 'Bolo de Chocolate');

    const planilha = planilhaDeAba(wb, 'Bolo de Chocolate', 'fichas.xlsx');

    expect(planilha).not.toBeNull();

    expect(planilha!.cabecalhos[0]).toBe('Ingrediente');

    expect(planilha!.cabecalhos).toContain('Quantidade Utilizada');

    expect(planilha!.linhas).toHaveLength(3);

    expect(planilha!.linhas[0]['Ingrediente']).toBe('Chocolate');

  });



  it('encerra a leitura ao encontrar linha vazia', () => {

    const wb = XLSX.utils.book_new();

    const sheet = XLSX.utils.aoa_to_sheet([

      ['Ingrediente', 'Quantidade', 'Unidade'],

      ['Farinha', '100', 'g'],

      ['Açúcar', '50', 'g'],

      [],

      ['Total', '150', 'g'],

    ]);

    XLSX.utils.book_append_sheet(wb, sheet, 'Brownie');

    const planilha = planilhaDeAba(wb, 'Brownie', 'f.xlsx');

    expect(planilha!.linhas).toHaveLength(2);

  });

});



describe('abas auxiliares', () => {

  it('ignora abas com nomes auxiliares conhecidos', () => {

    expect(abaAuxiliarIgnorada('Resumo de Precificação')).toBe(true);

    expect(abaAuxiliarIgnorada('Dashboard')).toBe(true);

    expect(abaAuxiliarIgnorada('Instruções')).toBe(true);

    expect(abaAuxiliarIgnorada('Brownie')).toBe(false);

  });



  it('detecta tabela de ficha pelos cabeçalhos', () => {

    expect(

      abaPareceTabelaFicha(['Produto', 'Ingrediente', 'Quantidade', 'Unidade']),

    ).toBe(true);

    expect(

      abaPareceTabelaFicha(['Ingrediente', 'Quantidade Utilizada', 'Unidade']),

    ).toBe(true);

    expect(abaPareceTabelaFicha(['Total', 'Valor'])).toBe(false);

  });

});



describe('agrupamento por produto', () => {

  it('agrupa linhas da mesma aba em fichas por produto', async () => {

    const item = itemDePlanilha([

      ['Produto', 'Ingrediente', 'Quantidade', 'Unidade'],

      ['Brownie', 'Chocolate', 300, 'g'],

      ['Brownie', 'Manteiga', 150, 'g'],

      ['Brownie', 'Açúcar', 200, 'g'],

      ['Bolo de Cenoura', 'Farinha', 250, 'g'],

      ['Bolo de Cenoura', 'Cenoura', 300, 'g'],

    ]);



    const { mapeamento } = sugerirMapeamentoLoteFichas([item]);

    const { cards } = construirFichasLote([item], {

      mapeamento,

      produtos: [],

      insumos: [],

    });



    expect(cards).toHaveLength(2);

    const brownie = cards.find((c) => c.nomeProduto === 'Brownie');

    const bolo = cards.find((c) => c.nomeProduto === 'Bolo de Cenoura');

    expect(brownie?.quantidadeIngredientes).toBe(3);

    expect(bolo?.quantidadeIngredientes).toBe(2);

    expect(fichaLoteEstaPronta(brownie!)).toBe(false);
    // Ingredientes novos exigem cadastro com dados de compra (modal) antes de Preparar
    expect(fichaLotePodePreparar(brownie!, mapeamento)).toBe(false);

    const { cards: preparados } = await prepararCardsComMock([brownie!, bolo!], mapeamento);
    expect(fichaLoteEstaPronta(preparados[0])).toBe(true);
    expect(fichaLoteEstaPronta(preparados[1])).toBe(true);

  });



  it('usa nome da aba como produto quando não há coluna Produto', async () => {

    const item = itemDePlanilha(

      [

        ['Tabela de Ingredientes e Insumos'],

        ['Obs'],

        [],

        ['Ingrediente', 'Quantidade Utilizada', 'Unidade', 'Custo Unitário'],

        ['Chocolate', '300', 'g', '0.05'],

        ['Manteiga', '150', 'g', '0.03'],

      ],

      { nomeAba: 'Bolo de Chocolate', nomeProdutoSugerido: 'Bolo de Chocolate' },

    );



    const { mapeamento } = sugerirMapeamentoLoteFichas([item]);

    expect(mapeamento['Ingrediente']).toBe(CAMPOS_FICHA.ingrediente);

    expect(mapeamento['Quantidade Utilizada']).toBe(CAMPOS_FICHA.quantidade);



    const { cards } = construirFichasLote([item], {

      mapeamento,

      produtos: [],

      insumos: [],

    });



    expect(cards).toHaveLength(1);

    expect(cards[0].nomeProduto).toBe('Bolo de Chocolate');

    expect(cards[0].quantidadeIngredientes).toBe(2);

    expect(fichaLoteEstaPronta(cards[0])).toBe(false);
    expect(fichaLotePodePreparar(cards[0], mapeamento)).toBe(false);

    const { cards: preparados } = await prepararCardsComMock(cards, mapeamento);
    expect(fichaLoteEstaPronta(preparados[0])).toBe(true);

  });



  it('importa várias abas realistas em sequência', async () => {

    const abas = ['Bolo de Chocolate', 'Brigadeiro Gourmet', 'Cupcake de Baunilha', 'Torta de Limão'];

    const itens = abas.map((nome) =>

      itemDePlanilha(

        [

          [`Ficha — ${nome}`],

          ['Observação'],

          [],

          ['Ingrediente', 'Quantidade Utilizada', 'Unidade'],

          ['Farinha', '100', 'g'],

          ['Açúcar', '80', 'g'],

          ['Ovo', '2', 'un'],

        ],

        { nomeAba: nome, nomeProdutoSugerido: nome },

      ),

    );



    expect(deveUsarFluxoFichasLote(itens)).toBe(true);

    const { mapeamento } = sugerirMapeamentoLoteFichas(itens);

    const { cards } = construirFichasLote(itens, {

      mapeamento,

      produtos: [],

      insumos: [],

    });



    expect(cards).toHaveLength(4);

    expect(cards.map((c) => c.nomeProduto).sort()).toEqual([...abas].sort());

    expect(contagemFichasLote(cards).ingredientes).toBe(12);

    expect(contagemFichasLote(cards).prontas).toBe(0);
    expect(cards.every((c) => fichaLotePodePreparar(c, mapeamento))).toBe(false);

    const { cards: preparados } = await prepararCardsComMock(cards, mapeamento);
    expect(contagemFichasLote(preparados).prontas).toBe(4);

  });



  it('importa 100 produtos com 5 ingredientes cada (500 linhas)', () => {

    const item = gerarPlanilha100Produtos();

    const { mapeamento } = sugerirMapeamentoLoteFichas([item]);

    expect(mapeamento['Produto']).toBe(CAMPOS_FICHA.produto);



    const produtos = Array.from({ length: 100 }, (_, i) => ({

      id: `p${i}`,

      nome: `Produto ${i + 1}`,

    }));

    const insumos = ['Farinha', 'Açúcar', 'Ovo', 'Leite', 'Manteiga'].map((nome, i) => ({

      id: `i${i}`,

      nome,

    }));



    const { cards, linhasOrfas } = construirFichasLote([item], {

      mapeamento,

      produtos,

      insumos,

    });



    expect(linhasOrfas).toHaveLength(0);

    expect(cards).toHaveLength(100);

    expect(contagemFichasLote(cards).prontas).toBe(100);

    expect(contagemFichasLote(cards).pendentes).toBe(0);

    expect(contagemFichasLote(cards).erros).toBe(0);

    expect(contagemFichasLote(cards).ingredientes).toBe(500);

  });



  it('com coluna Produto, não usa nome da aba', () => {

    const item = itemDePlanilha(

      [

        ['Produto', 'Ingrediente', 'Quantidade', 'Unidade'],

        ['Brownie', 'Chocolate', 100, 'g'],

      ],

      { nomeAba: 'Fichas Técnicas', nomeProdutoSugerido: '' },

    );



    const { mapeamento } = sugerirMapeamentoLoteFichas([item]);

    const { cards } = construirFichasLote([item], {

      mapeamento,

      produtos: [],

      insumos: [],

    });



    expect(cards[0].nomeProduto).toBe('Brownie');

    expect(cards[0].nomeProduto).not.toBe('Fichas Técnicas');

  });

});



describe('pendências e erros', () => {

  it('identifica produto inexistente, insumo inexistente, quantidade inválida e unidade desconhecida', () => {

    const item = itemDePlanilha([

      ['Produto', 'Ingrediente', 'Quantidade', 'Unidade'],

      ['Produto Novo', 'Ingrediente Novo', 100, 'xyz'],

      ['Produto Existente', 'Farinha', -5, 'g'],

      ['', 'Sem Produto', 100, 'g'],

      ['Outro Produto', '', 100, 'g'],

    ]);



    const { mapeamento } = sugerirMapeamentoLoteFichas([item]);

    const { cards, linhasOrfas, descartes } = construirFichasLote([item], {

      mapeamento,

      produtos: [{ id: 'p1', nome: 'Produto Existente' }],

      insumos: [{ id: 'i1', nome: 'Farinha' }],

    });



    expect(linhasOrfas.length).toBeGreaterThanOrEqual(1);



    const produtoNovo = cards.find((c) => c.nomeProduto === 'Produto Novo');

    expect(produtoNovo?.status).toBe('pendente');

    // Produto/insumo ausentes já vêm com decisão padrão (criar) — não bloqueiam
    expect(produtoNovo?.decisaoProdutoAusente).toBe('criar');

    expect(Object.keys(produtoNovo?.decisoesInsumos ?? {}).length).toBeGreaterThan(0);

    expect(produtoNovo?.pendencias.some((p) => p.tipo === 'unidade-desconhecida')).toBe(true);



    const prodExistente = cards.find((c) => c.nomeProduto === 'Produto Existente');

    expect(prodExistente?.status).toBe('erro');



    // Linha sem ingrediente permanece visível com pendência (nunca some em silêncio)
    const outro = cards.find((c) => c.nomeProduto === 'Outro Produto');

    expect(outro).toBeDefined();

    expect(outro?.pendencias.some((p) => p.tipo === 'campo-obrigatorio')).toBe(true);

    expect(descartes?.some((d) => d.motivoTecnico === 'ingrediente-nao-identificado')).toBe(
      true,
    );

  });



  it('aplica ações em lote para criar produtos e ingredientes', async () => {

    const item = itemDePlanilha([

      ['Produto', 'Ingrediente', 'Quantidade', 'Unidade'],

      ['Novo Produto', 'Novo Ingrediente', 100, 'g'],

    ]);



    const { mapeamento } = sugerirMapeamentoLoteFichas([item]);

    const { cards } = construirFichasLote([item], {

      mapeamento,

      produtos: [],

      insumos: [],

    });



    expect(fichaLoteEstaPronta(cards[0])).toBe(false);
    expect(fichaLotePodePreparar(cards[0], mapeamento)).toBe(false);



    const resolvido = aplicarAcaoLoteFichas(cards, { tipo: 'resolver-iguais-criar' }, mapeamento);

    expect(resolvido[0].decisaoProdutoAusente).toBe('criar');

    expect(fichaLoteEstaPronta(resolvido[0])).toBe(false);

    const { cards: preparados } = await prepararCardsComMock(resolvido, mapeamento);
    expect(fichaLoteEstaPronta(preparados[0])).toBe(true);

  });



  it('ficha com erro não impede outras de ficarem prontas', async () => {

    const item = itemDePlanilha([

      ['Produto', 'Ingrediente', 'Quantidade', 'Unidade'],

      ['OK', 'Farinha', 100, 'g'],

      ['Erro', 'Farinha', -1, 'g'],

    ]);



    const { mapeamento } = sugerirMapeamentoLoteFichas([item]);

    const { cards } = construirFichasLote([item], {

      mapeamento,

      produtos: [],

      insumos: [{ id: 'i1', nome: 'Farinha' }],

    });



    const ok = cards.find((c) => c.nomeProduto === 'OK');

    const erro = cards.find((c) => c.nomeProduto === 'Erro');

    expect(fichaLoteEstaPronta(ok!)).toBe(false);
    expect(fichaLotePodePreparar(ok!, mapeamento)).toBe(true);

    expect(erro?.status).toBe('erro');

    const { cards: preparados } = await prepararCardsComMock(
      cards.filter((c) => c.nomeProduto === 'OK'),
      mapeamento,
    );
    expect(fichaLoteEstaPronta(preparados[0])).toBe(true);
    expect(contagemFichasLote([...preparados, erro!]).prontas).toBe(1);

    expect(contagemFichasLote(cards).erros).toBe(1);

  });

});


