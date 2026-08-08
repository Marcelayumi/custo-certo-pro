import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { montarApresentacaoCard } from '@/lib/importacao/lote/apresentacaoRevisaoFicha';
import {
  construirFichasLote,
  contagemFichasLote,
  sugerirMapeamentoLoteFichas,
} from '@/lib/importacao/lote/fichasLote';
import { planilhaDeAba } from '@/lib/importacao/lote/lerFontesImportacao';
import {
  classificarLinhaIngrediente,
  detectarPossivelAbaIngredientes,
  deveMostrarOrientacaoEscolhaFichas,
  deveSugerirImportarIngredientesPrimeiro,
  montarMapaInsumosCompra,
  montarSugestaoOrientacaoEscolhaFichas,
} from '@/lib/importacao/lote/statusIngredienteRevisao';
import type { FichaLoteCard, ItemImportacao, LinhaFichaLote } from '@/lib/importacao/lote/tiposLote';
import {
  montarInsumoInputDeCompra,
  PRECO_FICTICIO_IMPORTACAO_PROIBIDO,
} from '@/lib/importacao/insumos/regraQuantidadeFichaVsCompra';

function itemDePlanilha(
  linhas: (string | number)[][],
  opts?: { nomeAba?: string; nomeProdutoSugerido?: string },
): ItemImportacao {
  const nomeAba = opts?.nomeAba ?? 'Dados';
  const wb = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet(linhas);
  XLSX.utils.book_append_sheet(wb, sheet, nomeAba);
  const planilha = planilhaDeAba(wb, nomeAba, 'teste.xlsx')!;
  return {
    id: `item-${nomeAba}`,
    nomeArquivo: 'teste.xlsx',
    nomeAba: opts?.nomeAba,
    nomeProdutoSugerido: opts?.nomeProdutoSugerido ?? opts?.nomeAba ?? '',
    origem: opts?.nomeAba ? 'aba' : 'arquivo',
    planilha,
  };
}

function linhaBase(partial: Partial<LinhaFichaLote>): LinhaFichaLote {
  return {
    indice: 0,
    numeroLinhaPlanilha: 2,
    registro: null,
    status: 'ok',
    avisos: [],
    valoresOriginais: {},
    ...partial,
  };
}

describe('statusIngredienteRevisao — semântica pronto vs identificado', () => {
  it('ingrediente identificado + cadastro completo → pronto (check verde)', () => {
    const mapa = montarMapaInsumosCompra([
      {
        id: 'i1',
        nome: 'Farinha',
        custo_embalagem: 12,
        quantidade_embalagem: 1000,
      },
    ]);
    const status = classificarLinhaIngrediente(
      linhaBase({
        insumoSelecionadoId: 'i1',
        registro: { nomeProduto: 'Bolo', nomeInsumo: 'Farinha', quantidade: 100, unidade: 'g' },
      }),
      mapa,
    );
    expect(status).toBe('pronto');
  });

  it('ingrediente identificado + cadastro incompleto → NÃO pronto', () => {
    const mapa = montarMapaInsumosCompra([
      { id: 'i1', nome: 'Farinha', custo_embalagem: 0, quantidade_embalagem: 0 },
    ]);
    const status = classificarLinhaIngrediente(
      linhaBase({
        insumoSelecionadoId: 'i1',
        registro: { nomeProduto: 'Bolo', nomeInsumo: 'Farinha', quantidade: 100, unidade: 'g' },
      }),
      mapa,
    );
    expect(status).toBe('identificado-incompleto');
  });

  it('ingrediente inexistente → não encontrado', () => {
    const status = classificarLinhaIngrediente(
      linhaBase({
        insumoAusenteNome: 'Açafrão Especial',
        registro: {
          nomeProduto: 'Bolo',
          nomeInsumo: 'Açafrão Especial',
          quantidade: 5,
          unidade: 'g',
        },
      }),
      new Map(),
    );
    expect(status).toBe('nao-encontrado');
  });

  it('apresentação: completo → texto "pronto"; incompleto → sem verde de sucesso', () => {
    const mapeamento = {
      Produto: 'produto',
      Ingrediente: 'ingrediente',
      Quantidade: 'quantidade',
      Unidade: 'unidade',
    };
    const cardCompleto: FichaLoteCard = {
      id: '1',
      itemId: 'bolo',
      nomeProduto: 'Bolo',
      nomeArquivo: 'a.xlsx',
      origensAbas: [],
      status: 'pronta',
      pendencias: [],
      quantidadeIngredientes: 1,
      produtoEncontrado: true,
      decisoesInsumos: {},
      decisoesUnidades: {},
      decisaoProdutoAusente: 'criar',
      linhas: [
        linhaBase({
          insumoSelecionadoId: 'i1',
          registro: { nomeProduto: 'Bolo', nomeInsumo: 'Farinha', quantidade: 100, unidade: 'g' },
          valoresOriginais: {
            Produto: 'Bolo',
            Ingrediente: 'Farinha',
            Quantidade: '100',
            Unidade: 'g',
          },
        }),
      ],
    };
    const mapaOk = montarMapaInsumosCompra([
      { id: 'i1', nome: 'Farinha', custo_embalagem: 10, quantidade_embalagem: 1000 },
    ]);
    const apOk = montarApresentacaoCard(cardCompleto, mapeamento, mapaOk);
    expect(apOk.qtdProntos).toBe(1);
    expect(apOk.qtdIdentificadosIncompletos).toBe(0);
    expect(apOk.resumo.some((r) => r.nivel === 'ok' && r.texto.includes('pronto'))).toBe(true);
    expect(apOk.ingredientesOk[0].status).toBe('pronto');

    const mapaIncompleto = montarMapaInsumosCompra([
      { id: 'i1', nome: 'Farinha', custo_embalagem: 0, quantidade_embalagem: 0 },
    ]);
    const apInc = montarApresentacaoCard(cardCompleto, mapeamento, mapaIncompleto);
    expect(apInc.qtdProntos).toBe(0);
    expect(apInc.qtdIdentificadosIncompletos).toBe(1);
    expect(apInc.resumo.some((r) => r.nivel === 'ok' && /pronto/i.test(r.texto))).toBe(false);
    expect(apInc.resumo.some((r) => r.texto.includes('dados de compra'))).toBe(true);
    expect(apInc.ingredientesOk[0].status).toBe('identificado-incompleto');
  });
});

describe('orientação — importar ingredientes primeiro', () => {
  it('ficha com todos ingredientes completos → não sugere orientação', () => {
    const item = itemDePlanilha(
      [
        ['Ingrediente', 'Quantidade', 'Unidade'],
        ['Farinha', 100, 'g'],
        ['Açúcar', 50, 'g'],
      ],
      { nomeAba: 'Bolo', nomeProdutoSugerido: 'Bolo' },
    );
    const { mapeamento } = sugerirMapeamentoLoteFichas([item]);
    const insumos = [
      { id: 'i1', nome: 'Farinha' },
      { id: 'i2', nome: 'Açúcar' },
    ];
    const { cards } = construirFichasLote([item], {
      mapeamento,
      produtos: [{ id: 'p1', nome: 'Bolo' }],
      insumos,
    });
    const mapa = montarMapaInsumosCompra([
      { id: 'i1', nome: 'Farinha', custo_embalagem: 10, quantidade_embalagem: 1000 },
      { id: 'i2', nome: 'Açúcar', custo_embalagem: 8, quantidade_embalagem: 1000 },
    ]);
    const sug = deveSugerirImportarIngredientesPrimeiro({ cards, insumosPorId: mapa });
    expect(sug.sugerir).toBe(false);
  });

  it('ficha com muitos ingredientes ausentes → orientação aparece', () => {
    const linhas: (string | number)[][] = [['Ingrediente', 'Quantidade', 'Unidade']];
    for (let i = 1; i <= 8; i += 1) {
      linhas.push([`Ingrediente Extra ${i}`, 10 * i, 'g']);
    }
    const item = itemDePlanilha(linhas, { nomeAba: 'Torta', nomeProdutoSugerido: 'Torta' });
    const { mapeamento } = sugerirMapeamentoLoteFichas([item]);
    const { cards } = construirFichasLote([item], {
      mapeamento,
      produtos: [{ id: 'p1', nome: 'Torta' }],
      insumos: [],
    });
    const sug = deveSugerirImportarIngredientesPrimeiro({
      cards,
      insumosPorId: new Map(),
    });
    expect(sug.sugerir).toBe(true);
    expect(sug.totalFichas).toBe(1);
    expect(sug.semCadastroCompra).toBeGreaterThanOrEqual(5);
  });

  it('"Continuar com as fichas" equivale a dispensar orientação (fluxo atual intacto)', () => {
    // Sem sugestão forçada: cards com poucos ausentes seguem direto à revisão.
    const item = itemDePlanilha(
      [
        ['Ingrediente', 'Quantidade', 'Unidade'],
        ['Farinha', 100, 'g'],
      ],
      { nomeAba: 'Bolo', nomeProdutoSugerido: 'Bolo' },
    );
    const { mapeamento } = sugerirMapeamentoLoteFichas([item]);
    const { cards } = construirFichasLote([item], {
      mapeamento,
      produtos: [{ id: 'p1', nome: 'Bolo' }],
      insumos: [],
    });
    const sug = deveSugerirImportarIngredientesPrimeiro({
      cards,
      insumosPorId: new Map(),
      limiarAusentes: 5,
    });
    expect(sug.sugerir).toBe(false);
    expect(contagemFichasLote(cards).pendentes).toBeGreaterThan(0);
  });
});

describe('preservar fichas + rematch após importar ingredientes', () => {
  it('estado das fichas permanece disponível e matching é recalculado', () => {
    const item = itemDePlanilha(
      [
        ['Ingrediente', 'Quantidade', 'Unidade'],
        ['Farinha de Trigo', 400, 'g'],
        ['Açúcar Refinado', 200, 'g'],
        ['Ovos', 3, 'un'],
      ],
      { nomeAba: 'Bolo', nomeProdutoSugerido: 'Bolo' },
    );
    const { mapeamento } = sugerirMapeamentoLoteFichas([item]);

    const stash = {
      itensLote: [item],
      cardsFicha: [] as FichaLoteCard[],
      mapeamento,
    };

    const { cards: cardsAntes } = construirFichasLote(stash.itensLote, {
      mapeamento: stash.mapeamento,
      produtos: [{ id: 'p1', nome: 'Bolo' }],
      insumos: [],
    });
    stash.cardsFicha = cardsAntes;
    const pendAntes = cardsAntes[0].pendencias.filter((p) => p.tipo === 'insumo-inexistente').length;
    expect(pendAntes).toBe(3);

    // Simula retorno após importar ingredientes (estado preservado em memória)
    const insumosNovos = [
      { id: 'i1', nome: 'Farinha de Trigo' },
      { id: 'i2', nome: 'Açúcar Refinado' },
      { id: 'i3', nome: 'Ovos' },
    ];
    const { cards: cardsDepois } = construirFichasLote(
      stash.itensLote,
      {
        mapeamento: stash.mapeamento,
        produtos: [{ id: 'p1', nome: 'Bolo' }],
        insumos: insumosNovos,
      },
      stash.cardsFicha,
    );

    const pendDepois = cardsDepois[0].pendencias.filter(
      (p) => p.tipo === 'insumo-inexistente',
    ).length;
    expect(pendDepois).toBe(0);
    expect(pendDepois).toBeLessThan(pendAntes);

    const mapa = montarMapaInsumosCompra(
      insumosNovos.map((i) => ({
        ...i,
        custo_embalagem: 10,
        quantidade_embalagem: 1000,
      })),
    );
    const ap = montarApresentacaoCard(cardsDepois[0], mapeamento, mapa);
    expect(ap.qtdProntos).toBe(3);
  });
});

describe('detecção de aba de ingredientes', () => {
  it('aba claramente de ingredientes → pode ser sugerida', () => {
    const det = detectarPossivelAbaIngredientes([
      {
        nomeArquivo: 'precificacao.xlsx',
        nomeAba: 'Ingredientes',
        cabecalhos: ['Ingrediente', 'Preço', 'Quantidade da embalagem', 'Unidade'],
      },
    ]);
    expect(det).not.toBeNull();
    expect(det?.nomeAba).toBe('Ingredientes');
  });

  it('aba ambígua → não classificar automaticamente', () => {
    const det = detectarPossivelAbaIngredientes([
      {
        nomeArquivo: 'precificacao.xlsx',
        nomeAba: 'Geral',
        cabecalhos: ['Nome', 'Observação', 'Código'],
      },
    ]);
    expect(det).toBeNull();
  });
});

describe('regra receita ≠ embalagem + sem preço fictício', () => {
  it('quantidade da receita nunca vira quantidade da embalagem', () => {
    const input = montarInsumoInputDeCompra({
      nome: 'Açúcar Refinado',
      custo_embalagem: 9.9,
      quantidadeEmbalagem: 1000,
      unidadeCompra: 'g',
    });
    expect(input.quantidade_embalagem).toBe(1000);
    expect(input.quantidade_embalagem).not.toBe(350);
  });

  it('preço fictício não é criado', () => {
    expect(PRECO_FICTICIO_IMPORTACAO_PROIBIDO).toBe(0.01);
    const input = montarInsumoInputDeCompra({
      nome: 'Farinha',
      custo_embalagem: 15,
      quantidadeEmbalagem: 1000,
      unidadeCompra: 'g',
    });
    expect(input.custo_embalagem).not.toBe(PRECO_FICTICIO_IMPORTACAO_PROIBIDO);
  });
});

describe('orientação ao escolher Fichas Técnicas (sem base antes)', () => {
  it('Cenário 1: escolhe fichas sem base → modal deve aparecer', () => {
    expect(
      deveMostrarOrientacaoEscolhaFichas({
        faseOrientacao: 'idle',
        baseSeraProcessadaAntes: false,
      }),
    ).toBe(true);
    const sug = montarSugestaoOrientacaoEscolhaFichas({
      totalFichas: 2,
      totalIngredientesEstimado: 12,
    });
    expect(sug.sugerir).toBe(true);
    expect(sug.motivo).toBe('escolha-fichas-sem-base');
  });

  it('Cenário 2: continuar com as fichas → dispensa e fluxo segue', () => {
    expect(
      deveMostrarOrientacaoEscolhaFichas({
        faseOrientacao: 'dispensada',
        baseSeraProcessadaAntes: false,
      }),
    ).toBe(false);
  });

  it('Cenário 3: base válida processada antes → não mostrar alerta', () => {
    expect(
      deveMostrarOrientacaoEscolhaFichas({
        faseOrientacao: 'idle',
        baseSeraProcessadaAntes: true,
      }),
    ).toBe(false);
  });
});
