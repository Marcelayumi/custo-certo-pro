import { describe, expect, it } from 'vitest';
import { sugerirMapeamentoColunas } from '@/lib/importacao/mapeamentoColunas';
import { construirPreVisualizacaoFichas } from '@/lib/importacao/validarFichas';
import { DEFINICAO_IMPORTACAO_FICHAS } from '@/lib/importacao/tipos/fichas';
import { interpretarEstruturaReceitaDaMatriz } from '@/lib/importacao/lote/interpretarEstruturaReceita';

/**
 * Custo Total / Valor Total jamais alimentam quantidade.
 */
describe('regressão — Custo Total nunca vira quantidade', () => {
  it('A: Quantidade Utilizada = 500; Custo Total ignorado', () => {
    const cabecalhos = [
      'Ingrediente',
      'Quantidade Utilizada',
      'Unidade',
      'Custo Unitário',
      'Custo Total',
    ];
    const sug = sugerirMapeamentoColunas(cabecalhos, DEFINICAO_IMPORTACAO_FICHAS);
    expect(sug.mapeamento['Quantidade Utilizada']).toBe('quantidade');
    expect(sug.mapeamento['Custo Total']).not.toBe('quantidade');
    expect(sug.mapeamento['Custo Unitário']).not.toBe('quantidade');

    const { linhas } = construirPreVisualizacaoFichas({
      linhas: [
        {
          Ingrediente: 'Farinha',
          'Quantidade Utilizada': '500',
          Unidade: 'g',
          'Custo Unitário': '0,005',
          'Custo Total': '2,49',
        },
      ],
      mapeamento: sug.mapeamento,
      produtos: [{ id: 'p1', nome: 'Produto' }],
      insumos: [{ id: 'i1', nome: 'Farinha' }],
      nomeProdutoPadrao: 'Produto',
    });
    expect(linhas[0]?.registro?.quantidade).toBe(500);
    expect(linhas[0]?.registro?.quantidade).not.toBe(2.49);
  });

  it('B: Quantidade = 500; Valor Total ignorado', () => {
    const cabecalhos = ['Ingrediente', 'Quantidade', 'Unidade', 'Valor Total'];
    const sug = sugerirMapeamentoColunas(cabecalhos, DEFINICAO_IMPORTACAO_FICHAS);
    expect(sug.mapeamento.Quantidade).toBe('quantidade');
    expect(sug.mapeamento['Valor Total']).not.toBe('quantidade');

    const { linhas } = construirPreVisualizacaoFichas({
      linhas: [
        {
          Ingrediente: 'Farinha',
          Quantidade: '500',
          Unidade: 'g',
          'Valor Total': '2,49',
        },
      ],
      mapeamento: sug.mapeamento,
      produtos: [{ id: 'p1', nome: 'Produto' }],
      insumos: [{ id: 'i1', nome: 'Farinha' }],
      nomeProdutoPadrao: 'Produto',
    });
    expect(linhas[0]?.registro?.quantidade).toBe(500);
  });

  it('C: sem coluna de quantidade → pendente; NUNCA Custo Total=2,49', () => {
    const cabecalhos = ['Ingrediente', 'Unidade', 'Custo Unitário', 'Custo Total'];
    const sug = sugerirMapeamentoColunas(cabecalhos, DEFINICAO_IMPORTACAO_FICHAS);
    expect(Object.values(sug.mapeamento)).not.toContain('quantidade');
    expect(sug.mapeamento['Custo Total']).not.toBe('quantidade');
    expect(sug.mapeamento['Custo Unitário']).not.toBe('quantidade');
    expect(sug.camposComDuvida).toContain('quantidade');

    const { linhas } = construirPreVisualizacaoFichas({
      linhas: [
        {
          Ingrediente: 'Farinha',
          Unidade: 'g',
          'Custo Unitário': '0,005',
          'Custo Total': '2,49',
        },
      ],
      mapeamento: sug.mapeamento,
      produtos: [{ id: 'p1', nome: 'Produto' }],
      insumos: [{ id: 'i1', nome: 'Farinha' }],
      nomeProdutoPadrao: 'Produto',
    });
    const qtd = linhas[0]?.registro?.quantidade;
    expect(qtd == null || qtd === 0 || Number.isNaN(qtd)).toBe(true);
    expect(qtd).not.toBe(2.49);
    expect(qtd).not.toBeCloseTo(2.49, 2);
  });

  it('D: embalagem Papel Celofane quantidade=60 (não 8,40)', () => {
    const cabecalhos = [
      'Ingrediente',
      'Quantidade',
      'Unidade',
      'Custo Unitário',
      'Custo Total',
    ];
    const sug = sugerirMapeamentoColunas(cabecalhos, DEFINICAO_IMPORTACAO_FICHAS);
    expect(sug.mapeamento.Quantidade).toBe('quantidade');
    expect(sug.mapeamento['Custo Total']).not.toBe('quantidade');

    const { linhas } = construirPreVisualizacaoFichas({
      linhas: [
        {
          Ingrediente: 'Papel Celofane',
          Quantidade: '60',
          Unidade: 'un',
          'Custo Unitário': '0,14',
          'Custo Total': '8,40',
          __secaoFicha: 'embalagens',
        },
      ],
      mapeamento: sug.mapeamento,
      produtos: [{ id: 'p1', nome: 'Produto' }],
      insumos: [{ id: 'e1', nome: 'Papel Celofane' }],
      nomeProdutoPadrao: 'Produto',
    });
    expect(linhas[0]?.registro?.quantidade).toBe(60);
    expect(linhas[0]?.registro?.quantidade).not.toBe(8.4);
  });

  it('E: Fita de Cetim | 6 | un | 0,60 | 3,60 → quantidade=6', () => {
    const cabecalhos = [
      'Ingrediente',
      'Quantidade',
      'Unidade',
      'Custo Unitário',
      'Custo Total',
    ];
    const sug = sugerirMapeamentoColunas(cabecalhos, DEFINICAO_IMPORTACAO_FICHAS);
    expect(sug.mapeamento.Quantidade).toBe('quantidade');
    expect(sug.mapeamento['Custo Total']).not.toBe('quantidade');

    const { linhas } = construirPreVisualizacaoFichas({
      linhas: [
        {
          Ingrediente: 'Fita de Cetim',
          Quantidade: '6',
          Unidade: 'un',
          'Custo Unitário': '0,60',
          'Custo Total': '3,60',
          __secaoFicha: 'embalagens',
        },
      ],
      mapeamento: sug.mapeamento,
      produtos: [{ id: 'p1', nome: 'Produto' }],
      insumos: [{ id: 'e-fita', nome: 'Fita de Cetim' }],
      nomeProdutoPadrao: 'Produto',
    });
    expect(linhas[0]?.registro?.quantidade).toBe(6);
    expect(linhas[0]?.registro?.quantidade).not.toBe(3.6);

    // Também via interpretação de seção com colunas financeiras à direita
    const matriz: unknown[][] = [
      ['Receita'],
      ['EMBALAGEM'],
      ['Item de Embalagem', 'Quantidade', 'Unidade', 'Custo Unitário', 'Custo Total'],
      ['Fita de Cetim', 6, 'un', 0.6, 3.6],
    ];
    const interp = interpretarEstruturaReceitaDaMatriz(matriz);
    const fitaExtra = interp.embalagensExtras.find((e) =>
      e.nome.toLowerCase().includes('fita'),
    );
    expect(fitaExtra?.quantidade).toBe(6);
    expect(fitaExtra?.quantidade).not.toBe(3.6);
  });

  it('interpretação: "60 un 8,40" NÃO vira 608.4', () => {
    const matriz: unknown[][] = [
      ['EMBALAGENS'],
      ['Papel Celofane', 60, 'un', 0.14, 8.4],
      ['Fita de Cetim', 6, 'un', 0.6, 3.6],
    ];
    const interp = interpretarEstruturaReceitaDaMatriz(matriz);
    const papel = interp.embalagensExtras.find((e) =>
      e.nome.toLowerCase().includes('papel'),
    );
    const fita = interp.embalagensExtras.find((e) => e.nome.toLowerCase().includes('fita'));
    expect(papel?.quantidade).toBe(60);
    expect(papel?.quantidade).not.toBe(608.4);
    expect(fita?.quantidade).toBe(6);
  });

  it('cabeçalhos financeiros nunca mapeiam como quantidade', () => {
    const financeiros = [
      'Custo Total',
      'Valor Total',
      'Subtotal',
      'Preço Total',
      'Custo da Receita',
      'Custo Total (R$)',
    ];
    for (const cab of financeiros) {
      const sug = sugerirMapeamentoColunas(
        ['Ingrediente', cab, 'Unidade'],
        DEFINICAO_IMPORTACAO_FICHAS,
      );
      expect(sug.mapeamento[cab]).not.toBe('quantidade');
    }
  });
});
