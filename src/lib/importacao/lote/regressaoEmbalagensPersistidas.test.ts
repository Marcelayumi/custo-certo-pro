import { describe, expect, it, vi } from 'vitest';
import {
  construirFichasLote,
  fichaLoteEstaPronta,
  sugerirMapeamentoLoteFichas,
} from '@/lib/importacao/lote/fichasLote';
import {
  executarImportacaoFichasLote,
  validarPayloadContraRevisao,
} from '@/lib/importacao/lote/executarFichasLote';
import { planilhaDeMatriz } from '@/lib/importacao/lote/lerFontesImportacao';
import { interpretarEstruturaReceitaDaMatriz } from '@/lib/importacao/lote/interpretarEstruturaReceita';
import type { ItemImportacao, FichaLoteCard } from '@/lib/importacao/lote/tiposLote';
import { normalizarTexto } from '@/lib/importacao/texto';
import type { FichaTecnicaUpsertApi } from '@/types/fichaTecnica';

/**
 * Nomes EXATOS do caso real (planilha + catálogo no banco).
 * Critério: resultado PERSISTIDO, não só estado intermediário.
 */
function matrizBemCasadoReal(): unknown[][] {
  return [
    ['Bem-Casado'],
    ['Rendimento da Receita', '60 unidades'],
    ['Tempo de Preparo (min)', 120],
    [],
    ['INGREDIENTES DA RECEITA (CMV)'],
    ['Ingrediente', 'Quantidade Utilizada', 'Unidade'],
    ['Farinha de Trigo', 500, 'g'],
    ['Açúcar Refinado', 200, 'g'],
    ['Ovos', 6, 'un'],
    ['Manteiga Sem Sal', 250, 'g'],
    ['Leite Condensado', 395, 'g'],
    ['Amêndoas Laminadas', 100, 'g'],
    ['Subtotal Ingredientes'],
    [],
    ['EMBALAGEM'],
    ['Item de Embalagem', 'Quantidade', 'Unidade'],
    ['Papel Celofane p/ Bem-Casado', 60, 'un'],
    ['Fita de Cetim', 6, 'un'],
    ['Subtotal Embalagem'],
  ];
}

function itemBemCasado(): ItemImportacao {
  const matriz = matrizBemCasadoReal();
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

const CATALOGO_VAZIO: Array<{ id: string; nome: string }> = [];

const CATALOGO_APOS_IMPORT = [
  { id: 'i-farinha', nome: 'Farinha de Trigo' },
  { id: 'i-acucar', nome: 'Açúcar Refinado' },
  { id: 'i-ovos', nome: 'Ovos' },
  { id: 'i-manteiga', nome: 'Manteiga Sem Sal' },
  { id: 'i-leite', nome: 'Leite Condensado' },
  { id: 'i-amendoas', nome: 'Amêndoas Laminadas' },
  { id: 'e-celofane', nome: 'Papel Celofane p/ Bem-Casado' },
  { id: 'e-fita', nome: 'Fita de Cetim' },
];

function montarStorePersistencia() {
  const fichas = new Map<string, FichaTecnicaUpsertApi>();
  const produtos = new Map<string, { id: string; nome: string; rendimento?: number; tempo?: number }>();
  const insumosPorNome = new Map(
    CATALOGO_APOS_IMPORT.map((i) => [normalizarTexto(i.nome), i.id] as const),
  );

  return {
    fichas,
    produtos,
    persistencia: {
      criarProduto: async (input: {
        nome: string;
        rendimento?: number;
        tempo_producao?: number;
      }) => {
        const id = `prod-${produtos.size + 1}`;
        produtos.set(id, {
          id,
          nome: input.nome,
          rendimento: input.rendimento,
          tempo: input.tempo_producao,
        });
        return { id, nome: input.nome };
      },
      criarInsumo: vi.fn(async () => {
        throw new Error('Não deve criar insumo a partir da ficha');
      }),
      salvarFicha: async (produtoId: string, body: FichaTecnicaUpsertApi) => {
        fichas.set(produtoId, structuredClone(body));
        return body;
      },
      obterFicha: async (produtoId: string) => {
        return fichas.get(produtoId) ?? { itens: [] };
      },
      resolverProdutoId: (n: string) => {
        for (const p of produtos.values()) {
          if (normalizarTexto(p.nome) === n) return p.id;
        }
        return undefined;
      },
      resolverInsumoId: (n: string) => insumosPorNome.get(n),
    },
  };
}

describe('regressão jornada real — Bem-Casado embalagens persistidas', () => {
  it('catálogo vazio → rematch → PUT com 6 INSUMO + 2 EMBALAGEM → releitura confirma', async () => {
    const item = itemBemCasado();
    const { mapeamento } = sugerirMapeamentoLoteFichas([item]);

    // 1) Catálogo inicialmente vazio
    const { cards: cardsVazios } = construirFichasLote([item], {
      produtos: [],
      insumos: CATALOGO_VAZIO,
      mapeamento,
    });
    const cardVazio = cardsVazios[0]!;
    expect(cardVazio.quantidadeIngredientes).toBe(6);
    expect(cardVazio.quantidadeEmbalagens).toBe(2);
    expect(
      cardVazio.linhas.filter((l) => l.registro?.papelItem === 'embalagem' && l.insumoAusenteNome)
        .length,
    ).toBe(2);

    // 2–5) Após importar catálogo (ingredientes + embalagens), rematch
    const { cards } = construirFichasLote(
      [item],
      { produtos: [], insumos: CATALOGO_APOS_IMPORT, mapeamento },
      cardsVazios,
    );
    const card = cards[0]!;
    expect(card.classificacaoReceita?.tipo).toBe('produto-final');
    expect(card.interpretacao?.modoProducao).toBe('lote');
    expect(card.interpretacao?.rendimento?.valor).toBe(60);
    expect(card.tempoPreparoConfirmado).toBe(120);

    const emb = card.linhas.filter((l) => l.registro?.papelItem === 'embalagem');
    expect(emb).toHaveLength(2);
    expect(emb.every((l) => !!l.insumoSelecionadoId && !l.insumoAusenteNome)).toBe(true);
    expect(
      emb.find((l) => /celofane/i.test(l.registro!.nomeInsumo))?.registro?.quantidade,
    ).toBe(60);
    expect(
      emb.find((l) => /fita/i.test(l.registro!.nomeInsumo))?.registro?.quantidade,
    ).toBe(6);

    // Produto resolvido para ficar "pronta"
    const cardPronto: FichaLoteCard = {
      ...card,
      produtoEncontrado: true,
      produtoIdExistente: 'prod-existente',
      produtoSelecionadoId: 'prod-existente',
      decisaoProdutoAusente: 'selecionar',
      status: 'pronta',
      pendencias: card.pendencias.filter((p) => p.tipo !== 'produto-inexistente'),
    };
    expect(fichaLoteEstaPronta(cardPronto)).toBe(true);

    // 6–9) Persistência + releitura
    const store = montarStorePersistencia();
    store.produtos.set('prod-existente', {
      id: 'prod-existente',
      nome: 'Bem-Casado',
      rendimento: 60,
      tempo: 120,
    });

    const resumo = await executarImportacaoFichasLote({
      cards: [cardPronto],
      mapeamento,
      apenasProntas: true,
      persistencia: store.persistencia,
    });

    expect(resumo.fichasImportadas).toBe(1);
    expect(resumo.fichasComErro).toBe(0);
    expect(store.persistencia.criarInsumo).not.toHaveBeenCalled();

    const gravada = await store.persistencia.obterFicha('prod-existente');
    const insumos = gravada.itens.filter((i) => i.tipoItem === 'INSUMO');
    const embalagens = gravada.itens.filter((i) => i.tipoItem === 'EMBALAGEM');
    expect(insumos).toHaveLength(6);
    expect(embalagens).toHaveLength(2);
    expect(embalagens.map((e) => e.insumoId).sort()).toEqual(['e-celofane', 'e-fita']);
    expect(embalagens.find((e) => e.insumoId === 'e-celofane')?.quantidade).toBe(60);
    expect(embalagens.find((e) => e.insumoId === 'e-fita')?.quantidade).toBe(6);
    expect(gravada.itens.some((i) => /subtotal/i.test(String(i.insumoId)))).toBe(false);

    const produto = store.produtos.get('prod-existente');
    // rendimento/tempo já no produto existente; criação nova testa payload
    expect(produto?.id).toBe('prod-existente');
  });

  it('NÃO grava ficha se embalagens da revisão sumirem do payload (drop silencioso)', async () => {
    const item = itemBemCasado();
    const { mapeamento } = sugerirMapeamentoLoteFichas([item]);
    const { cards } = construirFichasLote([item], {
      produtos: [{ id: 'p1', nome: 'Bem-Casado' }],
      insumos: CATALOGO_APOS_IMPORT.filter((i) => !i.id.startsWith('e-')),
      mapeamento,
    });
    const card = cards[0]!;
    // Embalagens presentes na revisão, sem vínculo
    expect(card.quantidadeEmbalagens).toBe(2);
    expect(fichaLoteEstaPronta(card)).toBe(false);

    // Força importação mesmo assim (simula bug antigo de status pronta)
    const cardForcado: FichaLoteCard = {
      ...card,
      status: 'pronta',
      produtoEncontrado: true,
      produtoIdExistente: 'p1',
      pendencias: [],
    };

    const salvarFicha = vi.fn();
    const resumo = await executarImportacaoFichasLote({
      cards: [cardForcado],
      mapeamento,
      apenasProntas: false,
      persistencia: {
        criarProduto: async () => ({ id: 'p1', nome: 'Bem-Casado' }),
        criarInsumo: async () => ({ id: 'x', nome: 'x' }),
        salvarFicha,
        resolverProdutoId: () => 'p1',
        resolverInsumoId: (n) =>
          CATALOGO_APOS_IMPORT.find((i) => normalizarTexto(i.nome) === n && !i.id.startsWith('e-'))
            ?.id,
      },
    });

    expect(salvarFicha).not.toHaveBeenCalled();
    expect(resumo.fichasImportadas).toBe(0);
    expect(resumo.fichasComErro).toBe(1);
    expect(resumo.detalhesErros[0]?.mensagem).toMatch(/embalagem|vínculo|payload/i);
  });

  it('validarPayloadContraRevisao detecta perda de embalagens', () => {
    const linhas = [
      {
        registro: {
          nomeProduto: 'X',
          nomeInsumo: 'Farinha',
          quantidade: 1,
          unidade: 'g' as const,
          papelItem: 'ingrediente' as const,
        },
      },
      {
        registro: {
          nomeProduto: 'X',
          nomeInsumo: 'Papel',
          quantidade: 60,
          unidade: 'unidade' as const,
          papelItem: 'embalagem' as const,
        },
      },
    ] as FichaLoteCard['linhas'];

    expect(
      validarPayloadContraRevisao(linhas, [
        { tipoItem: 'INSUMO', insumoId: '1', quantidade: 1 },
      ]),
    ).toMatch(/embalagem/i);

    expect(
      validarPayloadContraRevisao(linhas, [
        { tipoItem: 'INSUMO', insumoId: '1', quantidade: 1 },
        { tipoItem: 'EMBALAGEM', insumoId: '2', quantidade: 60 },
      ]),
    ).toBeNull();
  });

  it('cria produto novo com rendimento 60 e tempo 120 no payload', async () => {
    const item = itemBemCasado();
    const { mapeamento } = sugerirMapeamentoLoteFichas([item]);
    const { cards } = construirFichasLote([item], {
      produtos: [],
      insumos: CATALOGO_APOS_IMPORT,
      mapeamento,
    });
    const base = cards[0]!;
    expect(base.linhas.filter((l) => l.registro?.papelItem === 'embalagem' && l.insumoSelecionadoId)).toHaveLength(2);
    expect(base.linhas.filter((l) => l.registro && l.registro.papelItem !== 'embalagem' && l.insumoSelecionadoId)).toHaveLength(6);

    const card: FichaLoteCard = {
      ...base,
      produtoEncontrado: false,
      produtoIdExistente: undefined,
      produtoSelecionadoId: undefined,
      produtoSemelhante: undefined,
      decisaoProdutoAusente: 'criar',
      // remove pendência de produto para não bloquear outros caminhos
      pendencias: base.pendencias.filter((p) => p.tipo !== 'produto-inexistente'),
      status: 'pendente',
    };

    const criarProduto = vi.fn(async (input: {
      nome: string;
      rendimento?: number;
      tempo_producao?: number;
    }) => ({
      id: 'prod-novo',
      nome: input.nome,
    }));
    const store = new Map<string, FichaTecnicaUpsertApi>();

    const resumo = await executarImportacaoFichasLote({
      cards: [card],
      mapeamento,
      apenasProntas: false,
      persistencia: {
        criarProduto,
        criarInsumo: async () => ({ id: 'x', nome: 'x' }),
        salvarFicha: async (id, body) => {
          store.set(id, body);
        },
        obterFicha: async (id) => store.get(id) ?? { itens: [] },
        resolverInsumoId: (n) =>
          CATALOGO_APOS_IMPORT.find((i) => normalizarTexto(i.nome) === n)?.id,
      },
    });

    expect(resumo.fichasComErro).toBe(0);
    expect(resumo.detalhesErros).toEqual([]);
    expect(criarProduto).toHaveBeenCalled();
    const payload = criarProduto.mock.calls[0]![0] as {
      rendimento?: number;
      tempo_producao?: number;
    };
    expect(payload.rendimento).toBe(60);
    expect(payload.tempo_producao).toBe(120);

    const gravada = store.get('prod-novo')!;
    expect(gravada.itens.filter((i) => i.tipoItem === 'EMBALAGEM')).toHaveLength(2);
    expect(gravada.itens.filter((i) => i.tipoItem === 'INSUMO')).toHaveLength(6);
  });
});
