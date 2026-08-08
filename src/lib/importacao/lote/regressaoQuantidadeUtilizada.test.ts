import { describe, expect, it } from 'vitest';
import { sugerirMapeamentoColunas } from '@/lib/importacao/mapeamentoColunas';
import {
  construirFichasLote,
  DEFINICAO_IMPORTACAO_FICHAS_LOTE,
  sugerirMapeamentoLoteFichas,
} from '@/lib/importacao/lote/fichasLote';
import { planilhaDeMatriz } from '@/lib/importacao/lote/lerFontesImportacao';
import { DEFINICAO_IMPORTACAO_FICHAS } from '@/lib/importacao/tipos/fichas';
import type { ItemImportacao } from '@/lib/importacao/lote/tiposLote';
import { interpretarEstruturaReceitaDaMatriz } from '@/lib/importacao/lote/interpretarEstruturaReceita';

/**
 * Estrutura realista Bem-Casado: "Quantidade Utilizada" nos ingredientes
 * e "Quantidade" nas embalagens — empate que zerava as quantidades.
 */
function matrizBemCasadoQuantidadeUtilizada(): unknown[][] {
  return [
    ['BEM-CASADO'],
    ['Rendimento da Receita', '60 unidades'],
    ['Tempo de Preparo', '120 min'],
    [],
    ['INGREDIENTES DA RECEITA (CMV)'],
    [
      'Ingrediente',
      'Quantidade Utilizada',
      'Unidade',
      'Custo Unitário (R$)',
      'Custo Total (R$)',
    ],
    ['Farinha de Trigo', 500, 'g', 0.005, 2.49],
    ['Açúcar Refinado', 200, 'g', 0.0043, 0.86],
    ['Ovos', 6, 'un', 1.2417, 7.45],
    ['Manteiga sem Sal', 250, 'g', 0.038, 9.5],
    ['Leite Condensado', 395, 'g', 0.0172, 6.8],
    ['Amêndoas Laminadas', 100, 'g', 0.065, 6.5],
    [],
    ['EMBALAGEM'],
    ['Item de Embalagem', 'Quantidade', 'Unidade', 'Custo Unitário', 'Custo Total'],
    ['Papel Celofane p/ Bem-Casado', 60, 'un', 0.14, 8.4],
    ['Fita de Cetim', 6, 'un', 0.6, 3.6],
  ];
}

function itemDeMatriz(matriz: unknown[][]): ItemImportacao {
  const planilha = planilhaDeMatriz(matriz, 'bem-casado.xlsx')!;
  return {
    id: 'bem-casado',
    nomeArquivo: 'bem-casado.xlsx',
    nomeAba: 'Bem-Casado',
    nomeProdutoSugerido: 'Bem-Casado',
    planilha,
    origem: 'aba',
  };
}

describe('regressão — Quantidade Utilizada não pode zerar na ficha', () => {
  it('empate Quantidade Utilizada × Quantidade mapeia quantidade (não null)', () => {
    const cabecalhos = [
      'Ingrediente',
      'Quantidade Utilizada',
      'Unidade',
      'Item de Embalagem',
      'Quantidade',
    ];
    const sug = sugerirMapeamentoColunas(cabecalhos, DEFINICAO_IMPORTACAO_FICHAS_LOTE);
    expect(Object.values(sug.mapeamento)).toContain('quantidade');
    expect(sug.mapeamento['Quantidade Utilizada']).toBe('quantidade');
    expect(sug.camposComDuvida).not.toContain('quantidade');
  });

  it('Cenário A: Quantidade Utilizada = 500 g', () => {
    const sug = sugerirMapeamentoColunas(
      ['Ingrediente', 'Quantidade Utilizada', 'Unidade'],
      DEFINICAO_IMPORTACAO_FICHAS,
    );
    expect(sug.mapeamento['Quantidade Utilizada']).toBe('quantidade');
  });

  it('Cenário B: Qtd Utilizada = 200 g', () => {
    const sug = sugerirMapeamentoColunas(
      ['Ingrediente', 'Qtd Utilizada', 'Unidade'],
      DEFINICAO_IMPORTACAO_FICHAS,
    );
    expect(sug.mapeamento['Qtd Utilizada']).toBe('quantidade');
  });

  it('Cenário C: Quantidade = 6 un', () => {
    const sug = sugerirMapeamentoColunas(
      ['Ingrediente', 'Quantidade', 'Unidade'],
      DEFINICAO_IMPORTACAO_FICHAS,
    );
    expect(sug.mapeamento.Quantidade).toBe('quantidade');
  });

  it('Cenário D: não confundir Quantidade da Embalagem com quantidade da receita', () => {
    const sug = sugerirMapeamentoColunas(
      ['Ingrediente', 'Quantidade Utilizada', 'Quantidade da Embalagem', 'Unidade'],
      DEFINICAO_IMPORTACAO_FICHAS,
    );
    expect(sug.mapeamento['Quantidade Utilizada']).toBe('quantidade');
    expect(sug.mapeamento['Quantidade da Embalagem']).not.toBe('quantidade');
  });

  it('Bem-Casado: ingredientes e embalagens preservam quantidades do lote', () => {
    const matriz = matrizBemCasadoQuantidadeUtilizada();
    const item = itemDeMatriz(matriz);
    const { mapeamento } = sugerirMapeamentoLoteFichas([item]);
    const { cards } = construirFichasLote([item], {
      mapeamento,
      produtos: [],
      insumos: [
        { id: '1', nome: 'Farinha de Trigo', unidade_medida: 'g' },
        { id: '2', nome: 'Açúcar Refinado', unidade_medida: 'g' },
        { id: '3', nome: 'Ovos', unidade_medida: 'un' },
        { id: '4', nome: 'Manteiga sem Sal', unidade_medida: 'g' },
        { id: '5', nome: 'Leite Condensado', unidade_medida: 'g' },
        { id: '6', nome: 'Amêndoas Laminadas', unidade_medida: 'g' },
        { id: '7', nome: 'Papel Celofane p/ Bem-Casado', unidade_medida: 'un' },
        { id: '8', nome: 'Fita de Cetim', unidade_medida: 'un' },
      ] as never[],
    });

    expect(cards).toHaveLength(1);
    const card = cards[0]!;
    const porNome = Object.fromEntries(
      card.linhas
        .filter((l) => l.registro)
        .map((l) => [l.registro!.nomeInsumo, l.registro!]),
    );

    expect(porNome['Farinha de Trigo']?.quantidade).toBe(500);
    expect(porNome['Farinha de Trigo']?.unidade).toBe('g');
    expect(porNome['Açúcar Refinado']?.quantidade).toBe(200);
    expect(porNome['Ovos']?.quantidade).toBe(6);
    expect(porNome['Manteiga sem Sal']?.quantidade).toBe(250);
    expect(porNome['Leite Condensado']?.quantidade).toBe(395);
    expect(porNome['Amêndoas Laminadas']?.quantidade).toBe(100);

    // Cenário E — embalagens na ficha
    expect(porNome['Papel Celofane p/ Bem-Casado']?.quantidade).toBe(60);
    expect(['un', 'unidade']).toContain(porNome['Papel Celofane p/ Bem-Casado']?.unidade);
    expect(porNome['Fita de Cetim']?.quantidade).toBe(6);
    expect(['un', 'unidade']).toContain(porNome['Fita de Cetim']?.unidade);

    // Nenhuma quantidade inválida
    expect(card.linhas.every((l) => (l.registro?.quantidade ?? 0) > 0)).toBe(true);
  });

  it('Cenário F: rendimento 60 → lote; farinha permanece 500 g (não divide por unidade)', () => {
    const matriz = matrizBemCasadoQuantidadeUtilizada();
    const interp = interpretarEstruturaReceitaDaMatriz(matriz);
    expect(interp.rendimento?.valor).toBe(60);
    expect(interp.modoProducao).toBe('lote');
    expect(interp.tempoPreparoMinutos?.valor).toBe(120);

    const item = itemDeMatriz(matriz);
    const { mapeamento } = sugerirMapeamentoLoteFichas([item]);
    const { cards } = construirFichasLote([item], {
      mapeamento,
      produtos: [],
      insumos: [{ id: '1', nome: 'Farinha de Trigo', unidade_medida: 'g' }] as never[],
    });
    const farinha = cards[0]?.linhas.find((l) =>
      l.registro?.nomeInsumo.toLowerCase().includes('farinha'),
    );
    expect(farinha?.registro?.quantidade).toBe(500);
    expect(farinha?.registro?.quantidade).not.toBeCloseTo(500 / 60, 1);
  });
});
