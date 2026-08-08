import { describe, expect, it } from 'vitest';
import {
  montarApresentacaoCard,
  textosAcaoUnidadeIncompativel,
  tituloSituacaoFichaRevisao,
} from '@/lib/importacao/lote/apresentacaoRevisaoFicha';
import type { FichaLoteCard, LinhaFichaLote } from '@/lib/importacao/lote/tiposLote';

const mapeamento = {
  Produto: 'produto',
  Ingrediente: 'ingrediente',
  Quantidade: 'quantidade',
  Unidade: 'unidade',
};

function linha(
  partial: Partial<LinhaFichaLote> & {
    valoresOriginais: Record<string, string>;
    avisos?: LinhaFichaLote['avisos'];
  },
): LinhaFichaLote {
  return {
    indice: partial.indice ?? 0,
    numeroLinhaPlanilha: partial.numeroLinhaPlanilha ?? 2,
    registro: partial.registro ?? null,
    status: partial.status ?? 'valor-invalido',
    avisos: partial.avisos ?? [],
    valoresOriginais: partial.valoresOriginais,
    ...partial,
  };
}

function cardBase(overrides: Partial<FichaLoteCard> = {}): FichaLoteCard {
  return {
    id: '1',
    itemId: 'bolo',
    nomeProduto: 'Bolo de Chocolate',
    nomeArquivo: 'bolo.xlsx',
    origensAbas: [],
    linhas: [],
    status: 'pendente',
    pendencias: [],
    quantidadeIngredientes: 5,
    produtoEncontrado: false,
    decisoesInsumos: {},
    decisoesUnidades: {},
    decisaoProdutoAusente: 'criar',
    ...overrides,
  };
}

describe('montarApresentacaoCard', () => {
  it('expõe unidade inválida com nome do ingrediente e contexto', () => {
    const card = cardBase({
      status: 'pendente',
      produtoEncontrado: true,
      quantidadeIngredientes: 2,
      pendencias: [
        {
          tipo: 'unidade-desconhecida',
          mensagem: 'Unidade desconhecida',
          unidadeBruta: '5',
          numeroLinha: 3,
        },
      ],
      linhas: [
        linha({
          indice: 0,
          numeroLinhaPlanilha: 2,
          status: 'ok',
          avisos: [],
          registro: {
            nomeProduto: 'Bolo',
            nomeInsumo: 'Farinha',
            quantidade: 400,
            unidade: 'g',
          },
          valoresOriginais: {
            Produto: 'Bolo',
            Ingrediente: 'Farinha',
            Quantidade: '400',
            Unidade: 'g',
          },
        }),
        linha({
          indice: 1,
          numeroLinhaPlanilha: 3,
          status: 'unidade-desconhecida',
          avisos: [
            { codigo: 'unidade-desconhecida', mensagem: 'Unidade desconhecida: "5"' },
          ],
          registro: {
            nomeProduto: 'Bolo',
            nomeInsumo: 'Manteiga sem Sal',
            quantidade: 100,
            unidade: 'g',
          },
          valoresOriginais: {
            Produto: 'Bolo',
            Ingrediente: 'Manteiga sem Sal',
            Quantidade: '100',
            Unidade: '5',
            Preço: 'R$ 0,0050',
          },
        }),
      ],
    });

    const ap = montarApresentacaoCard(card, mapeamento);
    expect(ap.badge).toBe('unidade-invalida');
    expect(ap.rotuloBadge).toMatch(/necessári/i);
    expect(ap.rotuloBadge.toLowerCase()).not.toContain('erro');
    expect(ap.rotuloBadge).not.toBe('Pronta para importar');
    expect(ap.cartoesPendencia).toHaveLength(1);
    expect(ap.cartoesPendencia[0].titulo).toBe('Manteiga sem Sal');
    expect(ap.cartoesPendencia[0].valorEncontrado).toBe('5');
    expect(ap.cartoesPendencia[0].contexto.preco).toBe('R$ 0,0050');
    expect(ap.ingredientesOk).toHaveLength(1);
    expect(ap.ingredientesOk[0].nome).toBe('Farinha');
  });

  it('expõe quantidade inválida com valor encontrado', () => {
    const card = cardBase({
      status: 'erro',
      produtoEncontrado: true,
      quantidadeIngredientes: 1,
      pendencias: [
        { tipo: 'valor-invalido', mensagem: 'Quantidade inválida.', numeroLinha: 2 },
      ],
      linhas: [
        linha({
          indice: 0,
          numeroLinhaPlanilha: 2,
          status: 'valor-invalido',
          avisos: [{ codigo: 'valor-invalido', mensagem: 'Quantidade inválida.' }],
          registro: {
            nomeProduto: 'Bolo',
            nomeInsumo: 'Açúcar Refinado',
            quantidade: 0,
            unidade: 'g',
          },
          valoresOriginais: {
            Produto: 'Bolo',
            Ingrediente: 'Açúcar Refinado',
            Quantidade: 'quatrocentos',
            Unidade: 'g',
          },
        }),
      ],
    });

    const ap = montarApresentacaoCard(card, mapeamento);
    expect(ap.badge).toBe('quantidade-invalida');
    expect(ap.cartoesPendencia[0].titulo).toBe('Açúcar Refinado');
    expect(ap.cartoesPendencia[0].valorEncontrado).toBe('quatrocentos');
    expect(ap.cartoesPendencia[0].coluna).toBe('QUANTIDADE');
    expect(ap.resumoPendencias.some((i) => i.texto.includes('quantidade'))).toBe(true);
    expect(ap.resumoRecomendacoes).toEqual([]);
  });

  it('classifica incompatibilidade dimensional como recomendação', () => {
    const card = cardBase({
      status: 'pronta',
      produtoEncontrado: true,
      quantidadeIngredientes: 1,
      pendencias: [
        {
          tipo: 'unidade-incompativel',
          mensagem: 'dimensão',
          nomeItem: 'Fita de Cetim',
          unidadeUso: 'm',
          unidadeCatalogo: 'un',
          numeroLinha: 2,
        },
      ],
      linhas: [
        linha({
          indice: 0,
          numeroLinhaPlanilha: 2,
          status: 'ok',
          avisos: [],
          registro: {
            nomeProduto: 'Bolo',
            nomeInsumo: 'Fita de Cetim',
            quantidade: 6,
            unidade: 'm',
            papelItem: 'embalagem',
          },
          valoresOriginais: {
            Produto: 'Bolo',
            Ingrediente: 'Fita de Cetim',
            Quantidade: '6',
            Unidade: 'm',
          },
        }),
      ],
    });

    const ap = montarApresentacaoCard(card, mapeamento);
    expect(ap.resumoPendencias.map((i) => i.texto)).toEqual(
      expect.arrayContaining([expect.stringMatching(/Verificar unidade utilizada/i)]),
    );
    expect(
      ap.resumoPendencias
        .filter((i) => /unidade utilizada/i.test(i.texto))
        .every((i) => i.natureza === 'pendencia'),
    ).toBe(true);
    expect(
      ap.resumoRecomendacoes.some((i) => /unidade utilizada/i.test(i.texto)),
    ).toBe(false);
    // Com ação obrigatória, nunca badge verde / "Pronta"
    expect(ap.badge).not.toBe('pronta');
    expect(ap.rotuloBadge).not.toMatch(/Pronta para importar/i);
    expect(ap.rotuloBadge).toMatch(/necessári/i);

    const cartao = ap.cartoesPendencia.find((c) => c.tipo === 'unidade-incompativel');
    expect(cartao).toBeDefined();
    expect(cartao!.resumo).toMatch(/Verifique a unidade utilizada/i);
    expect(cartao!.explicacao).toMatch(/unidade utilizada nesta ficha é diferente/i);
    expect(cartao!.impacto).toMatch(/custo deste item permanecerá pendente/i);
    expect(cartao!.ondeResolver).toEqual([
      'Ficha Técnica → Embalagens da receita',
      'Ingredientes → Cadastro da embalagem',
    ]);
    expect(cartao!.resumo).toMatch(/embalagem "Fita de Cetim"/i);
    expect(cartao!.recomendacaoPosImportacao?.titulo).toMatch(/Recomendação após a importação/i);
    expect(cartao!.recomendacaoPosImportacao?.texto).toMatch(/não converte automaticamente/i);
    expect(JSON.stringify(cartao)).not.toMatch(/Esperávamos/i);
    expect(cartao!.esperado).toBeUndefined();
  });

  it('não marca Pronta nem "Tudo certo" quando existe ação obrigatória de compra', () => {
    const card = cardBase({
      status: 'pronta',
      produtoEncontrado: true,
      produtoSelecionadoId: 'p1',
      quantidadeIngredientes: 1,
      pendencias: [],
      linhas: [
        linha({
          indice: 0,
          numeroLinhaPlanilha: 2,
          status: 'ok',
          avisos: [],
          insumoSelecionadoId: 'i1',
          registro: {
            nomeProduto: 'Bolo',
            nomeInsumo: 'Farinha',
            quantidade: 400,
            unidade: 'g',
          },
          valoresOriginais: {
            Produto: 'Bolo',
            Ingrediente: 'Farinha',
            Quantidade: '400',
            Unidade: 'g',
          },
        }),
      ],
    });

    const insumos = new Map([
      [
        'i1',
        {
          id: 'i1',
          nome: 'Farinha',
          custo_embalagem: 0,
          quantidade_embalagem: 0,
        },
      ],
    ]);
    const ap = montarApresentacaoCard(card, mapeamento, insumos);
    expect(ap.qtdIdentificadosIncompletos).toBeGreaterThan(0);
    expect(ap.badge).not.toBe('pronta');
    expect(ap.rotuloBadge).not.toBe('Pronta para importar');
  });
});

describe('tituloSituacaoFichaRevisao', () => {
  it('nunca diz Tudo certo quando há ação obrigatória', () => {
    expect(
      tituloSituacaoFichaRevisao({ visualmentePronta: false, nAcoesObrigatorias: 1 }),
    ).not.toMatch(/Tudo certo/i);
    expect(
      tituloSituacaoFichaRevisao({ visualmentePronta: true, nAcoesObrigatorias: 0 }),
    ).toMatch(/Tudo certo/i);
  });
});

describe('textosAcaoUnidadeIncompativel', () => {
  it('orienta local de revisão e remove linguagem Esperávamos', () => {
    const t = textosAcaoUnidadeIncompativel({
      nomeItem: 'Fita de Cetim',
      ehEmbalagem: true,
    });
    expect(t.resumo).toMatch(/Ação|Verifique/i);
    expect(t.explicacao).toMatch(/diferente da unidade cadastrada/i);
    expect(t.impacto).toMatch(/permanecerá pendente/i);
    expect(t.ondeResolver?.[0]).toMatch(/Embalagens da receita/);
    expect(t.recomendacaoPosImportacao?.texto).not.toMatch(/Esperávamos/i);
    expect(JSON.stringify(t)).not.toMatch(/Esperávamos/i);
  });
});
