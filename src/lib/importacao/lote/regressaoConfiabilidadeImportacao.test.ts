import { describe, expect, it, vi } from 'vitest';
import { construirFichasLote, sugerirMapeamentoLoteFichas } from '@/lib/importacao/lote/fichasLote';
import { planilhaDeMatriz } from '@/lib/importacao/lote/lerFontesImportacao';
import { interpretarEstruturaReceitaDaMatriz } from '@/lib/importacao/lote/interpretarEstruturaReceita';
import { executarImportacaoFichasLote } from '@/lib/importacao/lote/executarFichasLote';
import type { ItemImportacao } from '@/lib/importacao/lote/tiposLote';
import { normalizarTexto } from '@/lib/importacao/texto';

function matrizBemCasado(): unknown[][] {
  return [
    ['Bem-Casado'],
    ['Rendimento da Receita', '60 unidades'],
    ['Tempo de Preparo (min)', 120],
    [],
    ['INGREDIENTES DA RECEITA (CMV)'],
    ['Ingrediente', 'Quantidade Utilizada', 'Unidade'],
    ['Farinha', 500, 'g'],
    ['Açúcar', 200, 'g'],
    ['Ovos', 6, 'un'],
    ['Manteiga', 250, 'g'],
    ['Leite Condensado', 395, 'g'],
    ['Amêndoas', 100, 'g'],
    ['Subtotal Ingredientes', 30, ''],
    [],
    ['EMBALAGEM'],
    ['Item de Embalagem', 'Quantidade', 'Unidade'],
    ['Papel Celofane', 60, 'un'],
    ['Fita de Cetim', 6, 'un'],
    ['Subtotal Embalagem', 12, ''],
  ];
}

function itemBemCasado(): ItemImportacao {
  const matriz = matrizBemCasado();
  const planilha = planilhaDeMatriz(matriz, 'bem-casado.xlsx')!;
  return {
    id: 'bem-casado',
    nomeArquivo: 'bem-casado.xlsx',
    nomeAba: 'Bem-Casado',
    nomeProdutoSugerido: 'Bem-Casado',
    planilha,
    origem: 'aba',
    interpretacaoReceita: interpretarEstruturaReceitaDaMatriz(matriz),
  };
}

describe('regressão Bem-Casado — lote, embalagens e prontidão', () => {
  it('interpreta lote 60, tempo 120, 6 ingredientes e 2 embalagens (sem Subtotal)', () => {
    const item = itemBemCasado();
    const { mapeamento } = sugerirMapeamentoLoteFichas([item]);
    const { cards } = construirFichasLote([item], {
      produtos: [],
      insumos: [
        { id: 'f1', nome: 'Farinha' },
        { id: 'f2', nome: 'Açúcar' },
        { id: 'f3', nome: 'Ovos' },
        { id: 'f4', nome: 'Manteiga' },
        { id: 'f5', nome: 'Leite Condensado' },
        { id: 'f6', nome: 'Amêndoas' },
        { id: 'e1', nome: 'Papel Celofane' },
        { id: 'e2', nome: 'Fita de Cetim' },
      ],
      mapeamento,
    });

    const card = cards.find((c) => /bem.?casado/i.test(c.nomeProduto))!;
    expect(card).toBeTruthy();
    expect(card.interpretacao?.modoProducao).toBe('lote');
    expect(card.interpretacao?.rendimento?.valor).toBe(60);
    expect(card.tempoPreparoConfirmado).toBe(120);
    expect(card.quantidadeIngredientes).toBe(6);
    expect(card.quantidadeEmbalagens).toBe(2);
    expect(card.classificacaoReceita?.tipo).toBe('produto-final');

    const embalagens = card.linhas.filter((l) => l.registro?.papelItem === 'embalagem');
    expect(embalagens).toHaveLength(2);
    const papel = embalagens.find((l) =>
      normalizarTexto(l.registro!.nomeInsumo).includes('celofane'),
    );
    const fita = embalagens.find((l) =>
      normalizarTexto(l.registro!.nomeInsumo).includes('fita'),
    );
    expect(papel?.registro?.quantidade).toBe(60);
    expect(fita?.registro?.quantidade).toBe(6);
    expect(papel?.insumoSelecionadoId).toBe('e1');
    expect(fita?.insumoSelecionadoId).toBe('e2');

    const nomes = card.linhas.map((l) => l.registro?.nomeInsumo ?? '');
    expect(nomes.some((n) => /subtotal/i.test(n))).toBe(false);
  });

  it('reutiliza embalagens do catálogo e vincula à ficha (0 duplicatas)', async () => {
    const item = itemBemCasado();
    const { mapeamento } = sugerirMapeamentoLoteFichas([item]);
    const { cards } = construirFichasLote([item], {
      produtos: [],
      insumos: [
        { id: 'f1', nome: 'Farinha' },
        { id: 'f2', nome: 'Açúcar' },
        { id: 'f3', nome: 'Ovos' },
        { id: 'f4', nome: 'Manteiga' },
        { id: 'f5', nome: 'Leite Condensado' },
        { id: 'f6', nome: 'Amêndoas' },
        { id: 'e1', nome: 'Papel Celofane' },
        { id: 'e2', nome: 'Fita de Cetim' },
      ],
      mapeamento,
    });

    const criarInsumo = vi.fn();
    const criarProduto = vi.fn(async (p: { nome: string }) => ({
      id: 'prod-1',
      nome: p.nome,
    }));
    const salvarFicha = vi.fn(async () => ({}));
    const insumosCatalogo = new Map([
      ['papel celofane', 'e1'],
      ['fita de cetim', 'e2'],
      ['farinha', 'f1'],
      ['acucar', 'f2'],
      ['ovos', 'f3'],
      ['manteiga', 'f4'],
      ['leite condensado', 'f5'],
      ['amendoas', 'f6'],
    ]);

    const cardPronto = {
      ...cards[0]!,
      produtoEncontrado: true,
      produtoIdExistente: 'prod-1',
      decisaoProdutoAusente: 'selecionar' as const,
      produtoSelecionadoId: 'prod-1',
      status: 'pronta' as const,
      pendencias: [],
    };

    await executarImportacaoFichasLote({
      cards: [cardPronto],
      mapeamento,
      apenasProntas: false,
      persistencia: {
        criarProduto,
        criarInsumo,
        salvarFicha,
        resolverProdutoId: () => 'prod-1',
        resolverInsumoId: (n) => insumosCatalogo.get(n),
      },
    });

    expect(criarInsumo).not.toHaveBeenCalled();
    expect(salvarFicha).toHaveBeenCalledTimes(1);
    const body = salvarFicha.mock.calls[0]![1] as {
      itens: Array<{ tipoItem: string; insumoId?: string; quantidade: number }>;
    };
    const embalagens = body.itens.filter((i) => i.tipoItem === 'EMBALAGEM');
    expect(embalagens).toHaveLength(2);
    expect(embalagens.map((e) => e.insumoId).sort()).toEqual(['e1', 'e2']);
    expect(embalagens.find((e) => e.insumoId === 'e1')?.quantidade).toBe(60);
    expect(embalagens.find((e) => e.insumoId === 'e2')?.quantidade).toBe(6);
  });

  it('rematch após catálogo: decisão "criar" antiga vira vínculo ao existir embalagem', () => {
    const item = itemBemCasado();
    const { mapeamento } = sugerirMapeamentoLoteFichas([item]);
    const { cards: semCatalogo } = construirFichasLote([item], {
      produtos: [],
      insumos: [
        { id: 'f1', nome: 'Farinha' },
        { id: 'f2', nome: 'Açúcar' },
        { id: 'f3', nome: 'Ovos' },
        { id: 'f4', nome: 'Manteiga' },
        { id: 'f5', nome: 'Leite Condensado' },
        { id: 'f6', nome: 'Amêndoas' },
      ],
      mapeamento,
    });
    const cardAntes = semCatalogo[0]!;
    expect(
      cardAntes.linhas.some(
        (l) =>
          l.registro?.papelItem === 'embalagem' &&
          l.insumoAusenteNome &&
          /celofane/i.test(l.insumoAusenteNome),
      ),
    ).toBe(true);

    const { cards: comCatalogo } = construirFichasLote(
      [item],
      {
        produtos: [],
        insumos: [
          { id: 'f1', nome: 'Farinha' },
          { id: 'f2', nome: 'Açúcar' },
          { id: 'f3', nome: 'Ovos' },
          { id: 'f4', nome: 'Manteiga' },
          { id: 'f5', nome: 'Leite Condensado' },
          { id: 'f6', nome: 'Amêndoas' },
          { id: 'e1', nome: 'Papel Celofane' },
          { id: 'e2', nome: 'Fita de Cetim' },
        ],
        mapeamento,
      },
      semCatalogo.map((c) => ({
        ...c,
        decisoesInsumos: {
          ...c.decisoesInsumos,
          [normalizarTexto('Papel Celofane')]: { decisao: 'criar' },
          [normalizarTexto('Fita de Cetim')]: { decisao: 'criar' },
        },
      })),
    );

    const card = comCatalogo[0]!;
    const emb = card.linhas.filter((l) => l.registro?.papelItem === 'embalagem');
    expect(emb).toHaveLength(2);
    expect(emb.every((l) => !l.insumoAusenteNome && l.insumoSelecionadoId)).toBe(true);
  });
});
