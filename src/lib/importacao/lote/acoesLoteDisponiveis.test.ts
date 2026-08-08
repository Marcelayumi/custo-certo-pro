import { describe, expect, it } from 'vitest';
import {
  contarImpactoAcaoLoteFichas,
  listarAcoesLoteDisponiveis,
  type FichaLoteCard,
} from '@/lib/importacao/lote';

function cardBase(partial: Partial<FichaLoteCard> & { id: string; nomeProduto: string }): FichaLoteCard {
  return {
    quantidadeIngredientes: 0,
    produtoEncontrado: true,
    produtoSemelhante: null,
    decisaoProdutoAusente: undefined,
    produtoSelecionadoId: undefined,
    decisoesInsumos: {},
    decisoesUnidades: {},
    linhas: [],
    pendencias: [],
    status: 'pronta',
    ...partial,
  } as FichaLoteCard;
}

describe('Resolva mais rápido — ações em lote', () => {
  it('mostra apenas ações aplicáveis com quantidade', () => {
    const cards: FichaLoteCard[] = [
      cardBase({
        id: 'c1',
        nomeProduto: 'Bolo',
        produtoEncontrado: false,
        produtoSemelhante: null,
        linhas: [
          {
            indice: 0,
            numeroLinhaPlanilha: 2,
            registro: null,
            status: 'ok',
            avisos: [],
            valoresOriginais: {},
            insumoAusenteNome: 'Farinha',
          } as FichaLoteCard['linhas'][number],
        ],
        pendencias: [{ tipo: 'produto-inexistente', nome: 'Bolo' }],
        status: 'pendente',
      }),
    ];

    const acoes = listarAcoesLoteDisponiveis(cards);
    expect(acoes.some((a) => a.acao.tipo === 'criar-todos-produtos')).toBe(true);
    expect(acoes.find((a) => a.acao.tipo === 'criar-todos-produtos')?.rotulo).toMatch(/1 produto/);
    expect(acoes.some((a) => a.acao.tipo === 'criar-todos-insumos')).toBe(true);
    expect(acoes.find((a) => a.acao.tipo === 'ignorar-todos-insumos-ausentes')?.protagonismo).toBe(
      'secundaria',
    );
  });

  it('não lista ações sem impacto', () => {
    const cards = [
      cardBase({
        id: 'c1',
        nomeProduto: 'Bolo',
        produtoEncontrado: true,
        linhas: [],
      }),
    ];
    expect(listarAcoesLoteDisponiveis(cards)).toEqual([]);
  });

  it('Ignorar ingredientes ausentes não recebe protagonismo de CTA recomendado', () => {
    const cards: FichaLoteCard[] = [
      cardBase({
        id: 'c1',
        nomeProduto: 'Bolo',
        produtoEncontrado: false,
        linhas: [
          {
            indice: 0,
            numeroLinhaPlanilha: 2,
            registro: null,
            status: 'ok',
            avisos: [],
            valoresOriginais: {},
            insumoAusenteNome: 'Farinha',
          } as FichaLoteCard['linhas'][number],
        ],
        status: 'pendente',
      }),
    ];
    const acoes = listarAcoesLoteDisponiveis(cards);
    const primaria = acoes.find((a) => a.protagonismo === 'primaria');
    expect(primaria?.acao.tipo).not.toBe('ignorar-todos-insumos-ausentes');
    expect(
      acoes.find((a) => a.acao.tipo === 'ignorar-todos-insumos-ausentes')?.protagonismo,
    ).toBe('secundaria');
  });

  it('contarImpacto bate com as ações listadas', () => {
    const cards: FichaLoteCard[] = [
      cardBase({
        id: 'c1',
        nomeProduto: 'Torta',
        produtoEncontrado: false,
        produtoSemelhante: null,
        status: 'pendente',
      }),
      cardBase({
        id: 'c2',
        nomeProduto: 'Bolo',
        produtoEncontrado: false,
        produtoSemelhante: null,
        status: 'pendente',
      }),
    ];
    expect(contarImpactoAcaoLoteFichas(cards, { tipo: 'criar-todos-produtos' }).quantidade).toBe(2);
  });
});
