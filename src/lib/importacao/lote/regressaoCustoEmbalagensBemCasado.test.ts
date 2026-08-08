/**
 * Regressão: Fita de Cetim não pode chegar à ficha com custo ~R$ 0,00.
 *
 * Causa raiz homologada: base de embalagens com Unidade="rolo" + Qtd=10 + Preço=R$6
 * virava unidade-escolha; escolher "m" persistia MM/10000 → precoUnitario 0,0006
 * → 6 un × 0,0006 = 0,0036 → formatarMoeda = R$ 0,00.
 *
 * Papel Celofane (pacote/100/R$14 → 0,14/un) permanecia correto.
 */
import { describe, expect, it, vi } from 'vitest';
import { criarPayloadApiFromForm } from '@/lib/api/insumoMappers';
import {
  fichaDetailParaFormulario,
  formularioParaFichaUpsertApi,
} from '@/lib/api/fichaTecnicaMappers';
import { analisarCorrecoesInsumos } from '@/lib/importacao/correcoesInteligentes';
import { aplicarPatchesEmLinhas } from '@/lib/importacao/correcoesInteligentes/aplicarCorrecoes';
import { interpretarCompraInsumo } from '@/lib/importacao/insumos/interpretarCompraInsumo';
import { detectarRegioesTabelaNaMatriz } from '@/lib/importacao/lote/detectarRegioesTabela';
import { executarImportacaoFichasLote } from '@/lib/importacao/lote/executarFichasLote';
import {
  construirFichasLote,
  sugerirMapeamentoLoteFichas,
} from '@/lib/importacao/lote/fichasLote';
import { interpretarEstruturaReceitaDaMatriz } from '@/lib/importacao/lote/interpretarEstruturaReceita';
import {
  abaPareceTabelaFicha,
  planilhaDeMatriz,
} from '@/lib/importacao/lote/lerFontesImportacao';
import { resolverMapeamentoParaRetomadaFichas } from '@/lib/importacao/orquestracaoJornadaMista';
import type { ItemImportacao } from '@/lib/importacao/lote/tiposLote';
import { normalizarTexto } from '@/lib/importacao/texto';
import { CAMPOS_INSUMO } from '@/lib/importacao/tipos/insumos';
import {
  construirPreVisualizacaoInsumos,
  paraInsumoInput,
} from '@/lib/importacao/validarInsumos';
import { diagnosticarCustoEmbalagemNaFicha } from '@/lib/fichas/diagnosticoCustoEmbalagem';
import { formatarMoeda } from '@/lib/formatters';
import type { FichaTecnicaUpsertApi } from '@/types/fichaTecnica';

const MAPEAMENTO_BASE_EMB = {
  Nome: CAMPOS_INSUMO.nome,
  'Unidade de Compra': CAMPOS_INSUMO.unidade,
  'Qtd. por Pacote': CAMPOS_INSUMO.quantidade,
  'Preço do Pacote': CAMPOS_INSUMO.preco,
  Categoria: CAMPOS_INSUMO.categoria,
};

function linhasBaseEmbalagensHomologacao(): Record<string, string>[] {
  return [
    {
      Nome: 'Papel Celofane p/ Bem-Casado',
      'Unidade de Compra': 'pacote',
      'Qtd. por Pacote': '100',
      'Preço do Pacote': '14,00',
      Categoria: 'Embalagem',
    },
    {
      Nome: 'Fita de Cetim',
      'Unidade de Compra': 'rolo',
      'Qtd. por Pacote': '10',
      'Preço do Pacote': '6,00',
      Categoria: 'Embalagem',
    },
  ];
}

function matrizBemCasado(): unknown[][] {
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

function itemFichaBemCasado(): ItemImportacao {
  const matriz = matrizBemCasado();
  const regioes = detectarRegioesTabelaNaMatriz(matriz);
  expect(regioes.length).toBeGreaterThanOrEqual(2);
  const planilha = planilhaDeMatriz(matriz, 'planilha.xlsx · Bem-Casado')!;
  expect(abaPareceTabelaFicha(planilha.cabecalhos)).toBe(true);

  return {
    id: 'arq-bc',
    nomeArquivo: 'planilha.xlsx',
    nomeAba: 'Bem-Casado',
    nomeProdutoSugerido: 'Bem-Casado',
    origem: 'aba',
    planilha,
    interpretacaoReceita: interpretarEstruturaReceitaDaMatriz(matriz),
  };
}

describe('regressão custo embalagens Bem-Casado (Fita vs Celofane)', () => {
  it('etapa 1–5: planilha → correções → preview → payload API (rolo≠metros)', () => {
    // 1. Leitura / interpretação de compra bruta
    const interpFita = interpretarCompraInsumo({
      precoBruto: '6,00',
      quantidadeBruta: '10',
      unidadeCompraBruta: 'rolo',
    });
    expect(interpFita.estado).toBe('ok');
    expect(interpFita.quantidade).toBe(10);
    expect(interpFita.unidade).toBe('unidade');
    expect(interpFita.preco).toBe(6);

    const interpCel = interpretarCompraInsumo({
      precoBruto: '14,00',
      quantidadeBruta: '100',
      unidadeCompraBruta: 'pacote',
    });
    expect(interpCel.quantidade).toBe(100);
    expect(interpCel.unidade).toBe('unidade');
    expect(interpCel.preco).toBe(14);

    // 2–4. Correções inteligentes (não oferecer unidade-escolha → m)
    const linhas = linhasBaseEmbalagensHomologacao();
    const { correcoes } = analisarCorrecoesInsumos({
      linhas,
      mapeamento: MAPEAMENTO_BASE_EMB,
    });
    const fitaCorr = correcoes.find(
      (c) =>
        c.valorOriginal.toLowerCase() === 'rolo' ||
        (c.contexto ?? '').toLowerCase().includes('fita'),
    );
    expect(correcoes.some((c) => c.tipo === 'unidade-escolha' && c.valorOriginal === 'rolo')).toBe(
      false,
    );
    expect(
      correcoes.some(
        (c) =>
          c.tipo === 'unidade-normalizada' &&
          c.valorOriginal.toLowerCase() === 'rolo' &&
          c.estado === 'aceita',
      ),
    ).toBe(true);
    void fitaCorr;

    const aplicadas = aplicarPatchesEmLinhas(linhas, correcoes);
    const fitaLinha = aplicadas.find((l) => /fita/i.test(l.Nome ?? ''))!;
    const celLinha = aplicadas.find((l) => /celofane/i.test(l.Nome ?? ''))!;
    expect(fitaLinha['Unidade de Compra']).toMatch(/^un/i);
    expect(celLinha['Unidade de Compra']).toMatch(/^un/i);

    // 5. Payload de criação
    const preview = construirPreVisualizacaoInsumos({
      linhas: aplicadas,
      mapeamento: MAPEAMENTO_BASE_EMB,
      existentes: [],
      tipoRegiao: 'embalagens',
    });
    const regFita = preview.find((p) => /fita/i.test(p.registro?.nome ?? ''))!.registro!;
    const regCel = preview.find((p) => /celofane/i.test(p.registro?.nome ?? ''))!.registro!;

    const apiFita = criarPayloadApiFromForm(paraInsumoInput(regFita));
    const apiCel = criarPayloadApiFromForm(paraInsumoInput(regCel));

    expect(apiFita).toMatchObject({
      unidadeMedida: 'UNIDADE',
      quantidadeLote: 10,
      precoLote: 6,
      tipo: 'EMBALAGEM',
    });
    expect(apiCel).toMatchObject({
      unidadeMedida: 'UNIDADE',
      quantidadeLote: 100,
      precoLote: 14,
      tipo: 'EMBALAGEM',
    });

    // Equivalente ao precoUnitarioCalculado do backend
    const custoUnitFita = apiFita.precoLote / apiFita.quantidadeLote;
    const custoUnitCel = apiCel.precoLote / apiCel.quantidadeLote;
    expect(custoUnitFita).toBeCloseTo(0.6, 6);
    expect(custoUnitCel).toBeCloseTo(0.14, 6);
  });

  it('prova do bug histórico: m+10+R$6 → MM/10000 → subtotal ficha ~0', () => {
    const preview = construirPreVisualizacaoInsumos({
      linhas: [
        {
          Nome: 'Fita de Cetim',
          Preço: '6,00',
          Quantidade: '10',
          Unidade: 'm',
          Categoria: 'Embalagem',
        },
      ],
      mapeamento: {
        Nome: CAMPOS_INSUMO.nome,
        Preço: CAMPOS_INSUMO.preco,
        Quantidade: CAMPOS_INSUMO.quantidade,
        Unidade: CAMPOS_INSUMO.unidade,
        Categoria: CAMPOS_INSUMO.categoria,
      },
      existentes: [],
      tipoRegiao: 'embalagens',
    });
    const api = criarPayloadApiFromForm(paraInsumoInput(preview[0]!.registro!));
    expect(api.unidadeMedida).toBe('MM');
    expect(api.quantidadeLote).toBe(10000);
    const unit = api.precoLote / api.quantidadeLote;
    expect(unit).toBeCloseTo(0.0006, 8);
    const subtotalFicha = 6 * unit;
    expect(subtotalFicha).toBeCloseTo(0.0036, 6);
    expect(formatarMoeda(subtotalFicha)).toBe('R$\xa00,00');
    expect(
      diagnosticarCustoEmbalagemNaFicha({
        quantidadeNaFicha: 6,
        custoUnitarioCatalogo: unit,
      }).inconsistente,
    ).toBe(true);
  });

  it('jornada completa: catálogo correto → rematch → ficha → custos diretos', async () => {
    // Catálogo após persistência correta (etapas 6–7)
    const catalogo = [
      {
        id: 'i-farinha',
        nome: 'Farinha de Trigo',
        tipo: 'INGREDIENTE' as const,
        custo_unitario: 0.00498,
      },
      {
        id: 'i-acucar',
        nome: 'Açúcar Refinado',
        tipo: 'INGREDIENTE' as const,
        custo_unitario: 0.0043,
      },
      { id: 'i-ovos', nome: 'Ovos', tipo: 'INGREDIENTE' as const, custo_unitario: 1.2416667 },
      {
        id: 'i-manteiga',
        nome: 'Manteiga Sem Sal',
        tipo: 'INGREDIENTE' as const,
        custo_unitario: 0.038,
      },
      {
        id: 'i-leite',
        nome: 'Leite Condensado',
        tipo: 'INGREDIENTE' as const,
        custo_unitario: 0.0172152,
      },
      {
        id: 'i-amendoas',
        nome: 'Amêndoas Laminadas',
        tipo: 'INGREDIENTE' as const,
        custo_unitario: 0.065,
      },
      // 8. GET catálogo: Celofane 0,14/un · Fita 0,60/un
      {
        id: 'e-celofane',
        nome: 'Papel Celofane p/ Bem-Casado',
        tipo: 'EMBALAGEM' as const,
        custo_unitario: 0.14,
        unidade_base: 'unidade' as const,
        quantidade_embalagem: 100,
        custo_embalagem: 14,
      },
      {
        id: 'e-fita',
        nome: 'Fita de Cetim',
        tipo: 'EMBALAGEM' as const,
        custo_unitario: 0.6,
        unidade_base: 'unidade' as const,
        quantidade_embalagem: 10,
        custo_embalagem: 6,
      },
    ];
    const tipos = new Map(catalogo.map((c) => [c.id, c.tipo]));
    const porNome = new Map(catalogo.map((c) => [normalizarTexto(c.nome), c.id]));
    const custoPorId = new Map(catalogo.map((c) => [c.id, c.custo_unitario]));

    const item = itemFichaBemCasado();
    const stash = {
      itensLote: [item],
      cardsFicha: [] as never[],
      mapeamento: {},
      cabecalhosLote: [] as string[],
      correcoes: [] as never[],
      catalogosDetectados: [] as never[],
    };
    const resolvido = resolverMapeamentoParaRetomadaFichas(stash);

    // 8–9. Rematch + payload ficha
    const { cards: cardsRematch } = construirFichasLote(
      stash.itensLote,
      {
        produtos: [{ id: 'p-bc', nome: 'Bem-Casado' }],
        insumos: catalogo.map(({ id, nome }) => ({ id, nome })),
        mapeamento: resolvido.mapeamento,
      },
      [],
    );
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
    expect(card.rendimentoConfirmado ?? card.interpretacao?.rendimento?.valor).toBeTruthy();
    expect(card.interpretacao?.rendimento?.valor).toBe(60);
    expect(card.interpretacao?.tempoPreparoMinutos?.valor).toBe(120);
    expect(card.quantidadeIngredientes).toBe(6);
    expect(card.quantidadeEmbalagens).toBe(2);

    const papel = card.linhas.find((l) =>
      normalizarTexto(l.registro?.nomeInsumo ?? '').includes('celofane'),
    )!;
    const fita = card.linhas.find((l) =>
      normalizarTexto(l.registro?.nomeInsumo ?? '').includes('fita'),
    )!;
    expect(papel.registro?.quantidade).toBe(60);
    expect(fita.registro?.quantidade).toBe(6);
    expect(papel.insumoSelecionadoId).toBe('e-celofane');
    expect(fita.insumoSelecionadoId).toBe('e-fita');

    const store = new Map<string, FichaTecnicaUpsertApi>();
    const persistencia = {
      criarProduto: vi.fn(async (p: { nome: string }) => ({ id: 'p-bc', nome: p.nome })),
      criarInsumo: vi.fn(),
      salvarFicha: async (produtoId: string, body: FichaTecnicaUpsertApi) => {
        store.set(produtoId, body);
        return {};
      },
      obterFicha: async (produtoId: string) => {
        const body = store.get(produtoId);
        if (!body) return { itens: [] };
        return {
          itens: body.itens.map((it) => {
            const tipoCat = it.insumoId ? tipos.get(it.insumoId) : undefined;
            return {
              tipoItem:
                tipoCat === 'EMBALAGEM'
                  ? ('EMBALAGEM' as const)
                  : tipoCat === 'INGREDIENTE'
                    ? ('INSUMO' as const)
                    : it.tipoItem!,
              insumoId: it.insumoId ?? null,
              preparoProdutoId: it.preparoProdutoId ?? null,
              quantidade: it.quantidade,
            };
          }),
        };
      },
      atualizarProduto: async () => {},
      resolverProdutoId: () => 'p-bc',
      resolverInsumoId: (n: string) => porNome.get(normalizarTexto(n)),
    };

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
      mapeamento: resolvido.mapeamento.length
        ? resolvido.mapeamento
        : sugerirMapeamentoLoteFichas([item]).mapeamento,
      apenasProntas: false,
      persistencia,
    });
    expect(resumo.fichasImportadas).toBe(1);
    expect(resumo.fichasComErro).toBe(0);

    // 10. GET ficha persistida
    const put = store.get('p-bc')!;
    const embPut = put.itens.filter((i) => i.tipoItem === 'EMBALAGEM');
    expect(embPut).toHaveLength(2);
    expect(embPut.find((i) => i.insumoId === 'e-celofane')?.quantidade).toBe(60);
    expect(embPut.find((i) => i.insumoId === 'e-fita')?.quantidade).toBe(6);

    // 11–12. Mapper do modal + subtotais (como EditorFichaTecnicaDialog)
    const detail = {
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
        tipoInsumo: it.tipoItem === 'EMBALAGEM' ? ('EMBALAGEM' as const) : ('INGREDIENTE' as const),
        unidadeMedida: 'UNIDADE' as const,
        quantidade: it.quantidade,
        custoLinha: (custoPorId.get(it.insumoId!) ?? 0) * it.quantidade,
        ordem,
      })),
    };

    const form = fichaDetailParaFormulario(detail);
    expect(form.embalagens).toHaveLength(2);

    const subCel = diagnosticarCustoEmbalagemNaFicha({
      quantidadeNaFicha: 60,
      custoUnitarioCatalogo: 0.14,
    });
    const subFita = diagnosticarCustoEmbalagemNaFicha({
      quantidadeNaFicha: 6,
      custoUnitarioCatalogo: 0.6,
    });
    expect(subCel.inconsistente).toBe(false);
    expect(subFita.inconsistente).toBe(false);
    expect(subCel.subtotal).toBeCloseTo(8.4, 2);
    expect(subFita.subtotal).toBeCloseTo(3.6, 2);

    const embalagensTotal = subCel.subtotal + subFita.subtotal;
    expect(embalagensTotal).toBeCloseTo(12.0, 2);

    // Ingredientes da planilha (totais da receita)
    const ingredientesTotal = 2.49 + 0.86 + 7.45 + 9.5 + 6.8 + 6.5;
    expect(ingredientesTotal).toBeCloseTo(33.6, 2);

    const diretoLote = ingredientesTotal + embalagensTotal;
    expect(diretoLote).toBeCloseTo(45.6, 2);
    const diretoUnidade = diretoLote / 60;
    expect(diretoUnidade).toBeCloseTo(0.76, 2);
    expect(formatarMoeda(diretoUnidade)).toMatch(/0,76/);

    // Releitura: salvar sem editar preserva qtds
    const put2 = formularioParaFichaUpsertApi(form);
    expect(put2.itens.find((i) => i.insumoId === 'e-celofane')?.quantidade).toBe(60);
    expect(put2.itens.find((i) => i.insumoId === 'e-fita')?.quantidade).toBe(6);
  });
});
