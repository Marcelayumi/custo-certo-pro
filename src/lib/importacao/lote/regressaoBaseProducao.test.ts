import { describe, expect, it } from 'vitest';
import { classificarTiposReceitaNoLote } from '@/lib/importacao/lote/classificarTipoReceitaImportacao';
import { construirFichasLote, sugerirMapeamentoLoteFichas } from '@/lib/importacao/lote/fichasLote';
import { planilhaDeMatriz } from '@/lib/importacao/lote/lerFontesImportacao';
import { interpretarEstruturaReceitaDaMatriz } from '@/lib/importacao/lote/interpretarEstruturaReceita';
import type { ItemImportacao } from '@/lib/importacao/lote/tiposLote';
import { normalizarTexto } from '@/lib/importacao/texto';

function itemDe(nome: string, matriz: unknown[][]): ItemImportacao {
  const planilha = planilhaDeMatriz(matriz, `${nome}.xlsx`)!;
  return {
    id: nome,
    nomeArquivo: `${nome}.xlsx`,
    nomeAba: nome,
    nomeProdutoSugerido: nome,
    planilha,
    origem: 'aba',
    interpretacaoReceita: interpretarEstruturaReceitaDaMatriz(matriz),
  };
}

describe('classificação Produto Final × Base para Produção', () => {
  it('referência cruzada: Ganache usada no Bolo → Base (alta)', () => {
    const mapa = classificarTiposReceitaNoLote([
      {
        nomeProduto: 'Ganache',
        nomesComponentes: ['Chocolate', 'Creme de leite'],
      },
      {
        nomeProduto: 'Bolo de Chocolate',
        nomesComponentes: ['Farinha', 'Ovos', 'Ganache'],
      },
    ]);
    expect(mapa.get(normalizarTexto('Ganache'))?.tipo).toBe('base-producao');
    expect(mapa.get(normalizarTexto('Ganache'))?.confianca).toBe('alta');
    expect(mapa.get(normalizarTexto('Ganache'))?.precisaConfirmar).toBe(false);
    expect(mapa.get(normalizarTexto('Bolo de Chocolate'))?.tipo).toBe('produto-final');
  });

  it('nome sugestivo sem cross-ref → média e pede confirmação', () => {
    const mapa = classificarTiposReceitaNoLote([
      { nomeProduto: 'Recheio de Ninho', nomesComponentes: ['Leite', 'Açúcar'] },
    ]);
    const c = mapa.get(normalizarTexto('Recheio de Ninho'));
    expect(c?.tipo).toBe('base-producao');
    expect(c?.confianca).toBe('media');
    expect(c?.precisaConfirmar).toBe(true);
  });

  it('lote real: Bolo usa Ganache como PREPARO, sem criar ingrediente Ganache', () => {
    const ganache = itemDe('Ganache', [
      ['Ganache'],
      ['Rendimento da Receita', '700 g'],
      [],
      ['Ingrediente', 'Quantidade Utilizada', 'Unidade'],
      ['Chocolate', 500, 'g'],
      ['Creme de leite', 300, 'g'],
    ]);
    const bolo = itemDe('Bolo de Chocolate', [
      ['Bolo de Chocolate'],
      ['Rendimento da Receita', '1 unidade'],
      [],
      ['Ingrediente', 'Quantidade Utilizada', 'Unidade'],
      ['Farinha', 300, 'g'],
      ['Ovos', 4, 'un'],
      ['Ganache', 200, 'g'],
    ]);
    const itens = [ganache, bolo];
    const { mapeamento } = sugerirMapeamentoLoteFichas(itens);
    const { cards } = construirFichasLote(itens, {
      produtos: [],
      insumos: [
        { id: 'i1', nome: 'Chocolate' },
        { id: 'i2', nome: 'Creme de leite' },
        { id: 'i3', nome: 'Farinha' },
        { id: 'i4', nome: 'Ovos' },
      ],
      mapeamento,
    });

    const cardGanache = cards.find((c) => normalizarTexto(c.nomeProduto) === 'ganache');
    const cardBolo = cards.find((c) =>
      normalizarTexto(c.nomeProduto).includes('bolo'),
    );
    expect(cardGanache?.classificacaoReceita?.tipo).toBe('base-producao');
    expect(cardBolo?.classificacaoReceita?.tipo).toBe('produto-final');

    const linhaGanache = cardBolo!.linhas.find(
      (l) => normalizarTexto(l.registro?.nomeInsumo ?? '') === 'ganache',
    );
    expect(linhaGanache?.registro?.papelItem).toBe('preparo');
    expect(linhaGanache?.registro?.quantidade).toBe(200);
    expect(linhaGanache?.insumoAusenteNome).toBeUndefined();
  });
});
