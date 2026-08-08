import { describe, expect, it, vi } from 'vitest';
import { detectarRegioesTabelaNaMatriz } from '@/lib/importacao/lote/detectarRegioesTabela';
import {
  abaPareceTabelaFicha,
  planilhaDeMatriz,
} from '@/lib/importacao/lote/lerFontesImportacao';
import { interpretarEstruturaReceitaDaMatriz } from '@/lib/importacao/lote/interpretarEstruturaReceita';
import {
  construirFichasLote,
  sugerirMapeamentoLoteFichas,
} from '@/lib/importacao/lote/fichasLote';
import { executarImportacaoFichasLote } from '@/lib/importacao/lote/executarFichasLote';
import {
  fichaDetailParaFormulario,
  formularioParaFichaUpsertApi,
} from '@/lib/api/fichaTecnicaMappers';
import { montarInsumoInputDeCompra } from '@/lib/importacao/insumos/regraQuantidadeFichaVsCompra';
import { resolverMapeamentoParaRetomadaFichas } from '@/lib/importacao/orquestracaoJornadaMista';
import type { ItemImportacao } from '@/lib/importacao/lote/tiposLote';
import type { FichaTecnicaDetailApi, FichaTecnicaUpsertApi } from '@/types/fichaTecnica';
import { normalizarTexto } from '@/lib/importacao/texto';
import { tipoLegadoParaApi } from '@/lib/api/insumoMappers';

/**
 * Matriz realista Bem-Casado: duas tabelas na mesma aba (dispara multi-região).
 */
function matrizBemCasadoDuasTabelas(): unknown[][] {
  return [
    ['Bem-Casado'],
    ['Rendimento da Receita', '60 unidades'],
    ['Tempo de Preparo (min)', 120],
    [],
    ['INGREDIENTES DA RECEITA (CMV)'],
    ['Ingrediente', 'Quantidade Utilizada', 'Unidade', 'Custo Unitário (R$)', 'Custo Total (R$)'],
    ['Farinha de Trigo', 500, 'g', 0.005, 2.49],
    ['Açúcar Refinado', 200, 'g', 0.0043, 0.86],
    ['Ovos', 6, 'un', 1.2417, 7.45],
    ['Manteiga Sem Sal', 250, 'g', 0.038, 9.5],
    ['Leite Condensado', 395, 'g', 0.0172, 6.8],
    ['Amêndoas Laminadas', 100, 'g', 0.065, 6.5],
    [],
    ['EMBALAGEM'],
    ['Item de Embalagem', 'Quantidade', 'Unidade', 'Custo Unitário', 'Custo Total'],
    ['Papel Celofane p/ Bem-Casado', 60, 'un', 0.14, 8.4],
    ['Fita de Cetim', 6, 'un', 0.6, 3.6],
  ];
}

/** Simula workbookParaItens após correção (planilhaDeMatriz quando seções da mesma ficha). */
function itemViaCaminhoUploadReal(matriz: unknown[][]): ItemImportacao {
  const regioes = detectarRegioesTabelaNaMatriz(matriz);
  expect(regioes.length).toBeGreaterThanOrEqual(2);
  const planilha = planilhaDeMatriz(matriz, 'planilha.xlsx · Bem-Casado')!;
  expect(abaPareceTabelaFicha(planilha.cabecalhos)).toBe(true);
  expect(planilha.linhas.filter((l) => l.__secaoFicha === 'embalagens')).toHaveLength(2);

  return {
    id: 'arq-0',
    nomeArquivo: 'planilha.xlsx',
    nomeAba: 'Bem-Casado',
    nomeProdutoSugerido: 'Bem-Casado',
    origem: 'aba',
    planilha,
    interpretacaoReceita: interpretarEstruturaReceitaDaMatriz(matriz),
  };
}

/**
 * Simula o bug real: ModalCadastroInsumo gravava categoria='ingrediente' para embalagens.
 * O backend reclassifica PUT EMBALAGEM → INSUMO pelo TipoInsumo do catálogo.
 */
function simularPersistenciaComTipoCatalogo(
  catalogoTipo: Map<string, 'INGREDIENTE' | 'EMBALAGEM'>,
) {
  const store = new Map<string, FichaTecnicaUpsertApi>();
  return {
    store,
    persistencia: {
      criarProduto: vi.fn(async (p: { nome: string }) => ({ id: 'p-bc', nome: p.nome })),
      criarInsumo: vi.fn(),
      salvarFicha: async (produtoId: string, body: FichaTecnicaUpsertApi) => {
        store.set(produtoId, body);
        return {};
      },
      obterFicha: async (produtoId: string) => {
        const body = store.get(produtoId);
        if (!body) return { itens: [] };
        // Backend: tipo do catálogo prevalece sobre tipoItem do PUT
        return {
          itens: body.itens.map((it) => {
            const tipoCat = it.insumoId ? catalogoTipo.get(it.insumoId) : undefined;
            const tipoItem =
              tipoCat === 'EMBALAGEM'
                ? ('EMBALAGEM' as const)
                : tipoCat === 'INGREDIENTE'
                  ? ('INSUMO' as const)
                  : it.tipoItem!;
            return {
              tipoItem,
              insumoId: it.insumoId ?? null,
              preparoProdutoId: it.preparoProdutoId ?? null,
              quantidade: it.quantidade,
            };
          }),
        };
      },
      atualizarProduto: async () => {},
      resolverProdutoId: () => 'p-bc',
      resolverInsumoId: (n: string) => {
        for (const [id, ] of catalogoTipo) {
          // resolved below via map nome→id in caller
          void id;
        }
        void n;
        return undefined;
      },
    },
  };
}

describe('jornada real — embalagens Bem-Casado (causa raiz categoria)', () => {
  it('BUG histórico: cadastrar embalagem como INGREDIENTE faz GET retornar 0 EMBALAGEM', async () => {
    // Prova do buraco: payload do modal antigo
    const payloadErrado = montarInsumoInputDeCompra({
      nome: 'Papel Celofane p/ Bem-Casado',
      custo_embalagem: 8.4,
      quantidadeEmbalagem: 60,
      unidadeCompra: 'unidade',
      categoria: 'ingrediente', // ← bug do ModalCadastroInsumo
    });
    expect(tipoLegadoParaApi(payloadErrado.categoria)).toBe('INGREDIENTE');

    const payloadCorreto = montarInsumoInputDeCompra({
      nome: 'Papel Celofane p/ Bem-Casado',
      custo_embalagem: 8.4,
      quantidadeEmbalagem: 60,
      unidadeCompra: 'unidade',
      categoria: 'embalagem',
    });
    expect(tipoLegadoParaApi(payloadCorreto.categoria)).toBe('EMBALAGEM');
  });

  it('jornada completa: catálogo com tipo EMBALAGEM → PUT → GET → modal 60/6', async () => {
    const matriz = matrizBemCasadoDuasTabelas();
    const item = itemViaCaminhoUploadReal(matriz);

    const stash = {
      itensLote: [item],
      cardsFicha: [] as never[],
      mapeamento: {},
      cabecalhosLote: [] as string[],
      correcoes: [] as never[],
      catalogosDetectados: [] as never[],
    };

    // IDs nascem no catálogo (não no início do teste)
    const catalogo = [
      { id: 'i-farinha', nome: 'Farinha de Trigo', tipo: 'INGREDIENTE' as const },
      { id: 'i-acucar', nome: 'Açúcar Refinado', tipo: 'INGREDIENTE' as const },
      { id: 'i-ovos', nome: 'Ovos', tipo: 'INGREDIENTE' as const },
      { id: 'i-manteiga', nome: 'Manteiga Sem Sal', tipo: 'INGREDIENTE' as const },
      { id: 'i-leite', nome: 'Leite Condensado', tipo: 'INGREDIENTE' as const },
      { id: 'i-amendoas', nome: 'Amêndoas Laminadas', tipo: 'INGREDIENTE' as const },
      { id: 'e-celofane', nome: 'Papel Celofane p/ Bem-Casado', tipo: 'EMBALAGEM' as const },
      { id: 'e-fita', nome: 'Fita de Cetim', tipo: 'EMBALAGEM' as const },
    ];
    const tipos = new Map(catalogo.map((c) => [c.id, c.tipo]));
    const porNome = new Map(catalogo.map((c) => [normalizarTexto(c.nome), c.id]));

    const resolvido = resolverMapeamentoParaRetomadaFichas(stash);
    // Rematch pós-catálogo
    const { cards: cardsRematch } = construirFichasLote(
      stash.itensLote,
      {
        produtos: [{ id: 'p-bc', nome: 'Bem-Casado' }],
        insumos: catalogo.map(({ id, nome }) => ({ id, nome })),
        mapeamento: resolvido.mapeamento,
      },
      [],
    );
    // irParaPreVisualizacao COM cardsAnteriores (correção da UI)
    const { cards } = construirFichasLote(
      stash.itensLote,
      {
        produtos: [{ id: 'p-bc', nome: 'Bem-Casado' }],
        insumos: catalogo.map(({ id, nome }) => ({ id, nome })),
        mapeamento: resolvido.mapeamento,
      },
      cardsRematch,
    );

    const card = cards.find((c) => /bem.?casado/i.test(c.nomeProduto))!;
    expect(card.quantidadeEmbalagens).toBe(2);
    expect(card.quantidadeIngredientes).toBe(6);

    const papel = card.linhas.find((l) =>
      normalizarTexto(l.registro?.nomeInsumo ?? '').includes('celofane'),
    );
    const fita = card.linhas.find((l) =>
      normalizarTexto(l.registro?.nomeInsumo ?? '').includes('fita'),
    );
    expect(papel?.registro?.papelItem).toBe('embalagem');
    expect(fita?.registro?.papelItem).toBe('embalagem');
    expect(papel?.registro?.quantidade).toBe(60);
    expect(fita?.registro?.quantidade).toBe(6);
    expect(papel?.insumoSelecionadoId).toBe('e-celofane');
    expect(fita?.insumoSelecionadoId).toBe('e-fita');

    const { store, persistencia } = simularPersistenciaComTipoCatalogo(tipos);
    persistencia.resolverInsumoId = (n: string) => porNome.get(n);

    const cardPronto = {
      ...card,
      produtoEncontrado: true,
      produtoIdExistente: 'p-bc',
      produtoSelecionadoId: 'p-bc',
      decisaoProdutoAusente: 'selecionar' as const,
      rendimentoConfirmado: 60,
      tempoPreparoConfirmado: 120,
      status: 'pronta' as const,
      pendencias: [],
    };

    const resumo = await executarImportacaoFichasLote({
      cards: [cardPronto],
      mapeamento: resolvido.mapeamento,
      apenasProntas: false,
      persistencia,
    });

    expect(resumo.fichasImportadas).toBe(1);
    expect(resumo.fichasComErro).toBe(0);

    const put = store.get('p-bc')!;
    expect(put.itens.filter((i) => i.tipoItem === 'EMBALAGEM')).toHaveLength(2);
    expect(put.itens.filter((i) => i.tipoItem === 'INSUMO')).toHaveLength(6);

    // GET com reclassificação correta pelo catálogo
    const gravada = await persistencia.obterFicha('p-bc');
    expect(gravada.itens.filter((i) => i.tipoItem === 'EMBALAGEM')).toHaveLength(2);

    const detail: FichaTecnicaDetailApi = {
      produtoId: 'p-bc',
      revisaoAtual: 1,
      custoTotalMateriais: 0,
      custoUnitarioProducao: 0,
      atualizadoEm: '2026-01-01T00:00:00Z',
      itens: put.itens.map((it, ordem) => ({
        tipoItem: it.tipoItem!,
        insumoId: it.insumoId ?? null,
        preparoProdutoId: null,
        nome: catalogo.find((c) => c.id === it.insumoId)?.nome ?? '',
        tipoInsumo: it.tipoItem === 'EMBALAGEM' ? 'EMBALAGEM' : 'INGREDIENTE',
        unidadeMedida: 'UNIDADE',
        quantidade: it.quantidade,
        custoLinha: 0,
        ordem,
      })),
    };

    const form = fichaDetailParaFormulario(detail);
    expect(form.embalagens).toHaveLength(2);
    expect(form.embalagens.find((e) => e.ingrediente_id === 'e-celofane')?.quantidade).toBe(60);
    expect(form.embalagens.find((e) => e.ingrediente_id === 'e-fita')?.quantidade).toBe(6);

    // Abrir + salvar sem editar
    const put2 = formularioParaFichaUpsertApi(form);
    expect(put2.itens.filter((i) => i.tipoItem === 'EMBALAGEM')).toHaveLength(2);
    expect(put2.itens.find((i) => i.insumoId === 'e-celofane')?.quantidade).toBe(60);
    expect(put2.itens.find((i) => i.insumoId === 'e-fita')?.quantidade).toBe(6);
  });

  it('proteção: catálogo INGREDIENTE para Celofane → GET 0 EMBALAGEM → importação FALHA', async () => {
    const matriz = matrizBemCasadoDuasTabelas();
    const item = itemViaCaminhoUploadReal(matriz);
    const { mapeamento } = sugerirMapeamentoLoteFichas([item]);

    // Catálogo errado (como ModalCadastroInsumo antigo)
    const catalogo = [
      { id: 'i-farinha', nome: 'Farinha de Trigo' },
      { id: 'i-acucar', nome: 'Açúcar Refinado' },
      { id: 'i-ovos', nome: 'Ovos' },
      { id: 'i-manteiga', nome: 'Manteiga Sem Sal' },
      { id: 'i-leite', nome: 'Leite Condensado' },
      { id: 'i-amendoas', nome: 'Amêndoas Laminadas' },
      { id: 'e-celofane', nome: 'Papel Celofane p/ Bem-Casado' },
      { id: 'e-fita', nome: 'Fita de Cetim' },
    ];
    const tipos = new Map<string, 'INGREDIENTE' | 'EMBALAGEM'>([
      ['i-farinha', 'INGREDIENTE'],
      ['i-acucar', 'INGREDIENTE'],
      ['i-ovos', 'INGREDIENTE'],
      ['i-manteiga', 'INGREDIENTE'],
      ['i-leite', 'INGREDIENTE'],
      ['i-amendoas', 'INGREDIENTE'],
      ['e-celofane', 'INGREDIENTE'], // ← errado
      ['e-fita', 'INGREDIENTE'], // ← errado
    ]);
    const porNome = new Map(catalogo.map((c) => [normalizarTexto(c.nome), c.id]));

    const { cards } = construirFichasLote([item], {
      produtos: [{ id: 'p-bc', nome: 'Bem-Casado' }],
      insumos: catalogo,
      mapeamento,
    });
    const card = cards[0]!;
    expect(card.quantidadeEmbalagens).toBe(2);

    const { persistencia } = simularPersistenciaComTipoCatalogo(tipos);
    persistencia.resolverInsumoId = (n: string) => porNome.get(n);

    const resumo = await executarImportacaoFichasLote({
      cards: [
        {
          ...card,
          produtoEncontrado: true,
          produtoIdExistente: 'p-bc',
          produtoSelecionadoId: 'p-bc',
          decisaoProdutoAusente: 'selecionar',
          rendimentoConfirmado: 60,
          tempoPreparoConfirmado: 120,
          status: 'pronta',
          pendencias: [],
        },
      ],
      mapeamento,
      apenasProntas: false,
      persistencia,
    });

    expect(resumo.fichasImportadas).toBe(0);
    expect(resumo.fichasComErro).toBe(1);
    expect(resumo.detalhesErros[0]?.mensagem).toMatch(/embalagem/i);
  });
});
