import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import {
  analisarEstruturaWorkbook,
  materializarCatalogoParaImportacaoInsumos,
} from '@/lib/importacao/lote/analisarEstruturaWorkbook';
import {
  construirFichasLote,
  fichaLotePodePreparar,
  sugerirMapeamentoLoteFichas,
} from '@/lib/importacao/lote/fichasLote';
import {
  abaPareceCatalogoEmbalagens,
  abaPareceCatalogoInsumos,
  abaPareceQualquerCatalogo,
  abaPareceTabelaFicha,
  deveUsarFluxoFichasLote,
  planilhaDeAba,
  planilhaDeMatriz,
  type CatalogoDetectadoFonte,
} from '@/lib/importacao/lote/lerFontesImportacao';
import {
  estimarQuantidadeFichasNoStash,
  deveExibirRevisaoFichasLote,
  resolverMapeamentoParaRetomadaFichas,
  type StashFichasPausadas,
} from '@/lib/importacao/orquestracaoJornadaMista';
import { construirPreVisualizacaoInsumos } from '@/lib/importacao/validarInsumos';
import { sugerirMapeamentoColunas } from '@/lib/importacao/mapeamentoColunas';
import { DEFINICAO_IMPORTACAO_INSUMOS } from '@/lib/importacao/tipos/insumos';
import type { ItemImportacao } from '@/lib/importacao/lote/tiposLote';
import { interpretarEstruturaReceitaDaMatriz } from '@/lib/importacao/lote/interpretarEstruturaReceita';

function matrizBemCasado(): unknown[][] {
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

function matrizFichaSimples(nome: string, ingrediente: string): unknown[][] {
  return [
    [nome.toUpperCase()],
    ['Rendimento da Receita', '12 unidades'],
    ['Tempo de Preparo', '40 min'],
    [],
    ['INGREDIENTES'],
    ['Ingrediente', 'Quantidade', 'Unidade', 'Custo Unitário', 'Custo Total'],
    [ingrediente, 100, 'g', 0.01, 1],
    ['Açúcar Refinado', 50, 'g', 0.004, 0.2],
  ];
}

function matrizBaseIngredientes(): unknown[][] {
  return [
    ['Base de Ingredientes'],
    ['Ingrediente', 'Unidade de Compra', 'Qtd. da Embalagem', 'Preço da Embalagem'],
    ['Farinha de Trigo', 'kg', 5, '24,90'],
    ['Açúcar Refinado', 'kg', 5, '21,50'],
    ['Ovos', 'dúzia', 12, '14,90'],
    ['Manteiga sem Sal', 'kg', 1, '38,00'],
    ['Leite Condensado', 'un', 1, '6,80'],
    ['Amêndoas Laminadas', 'kg', 1, '65,00'],
    ['Chocolate ao Leite', 'kg', 1, '45,00'],
    ['Cacau em Pó', 'kg', 1, '32,00'],
    ['Creme de Leite', 'un', 1, '3,50'],
    ['Nutella', 'kg', 1, '55,00'],
    ['Morango', 'kg', 1, '18,00'],
    ['Leite', 'L', 1, '5,00'],
    ['Fermento', 'g', 100, '4,00'],
    ['Baunilha', 'ml', 100, '12,00'],
    ['Sal', 'kg', 1, '2,00'],
  ];
}

function matrizBaseEmbalagens(): unknown[][] {
  return [
    ['Base de Embalagens'],
    ['Item de Embalagem', 'Unidade de Compra', 'Qtd. por Pacote', 'Preço do Pacote'],
    ['Papel Celofane p/ Bem-Casado', 'pacote', 100, '14,00'],
    ['Fita de Cetim', 'rolo', 10, '6,00'],
    ['Forminha de Cupcake', 'pacote', 100, '12,00'],
    ['Caixa para Bolo', 'un', 1, '4,20'],
    ['Saco Celofane', 'pacote', 50, '9,00'],
    ['Etiqueta', 'pacote', 100, '5,00'],
  ];
}

function workbookMisto5Fichas(): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  const abas: Array<{ nome: string; matriz: unknown[][] }> = [
    { nome: 'Base de Ingredientes', matriz: matrizBaseIngredientes() },
    { nome: 'Base de Embalagens', matriz: matrizBaseEmbalagens() },
    { nome: 'Bem-Casado', matriz: matrizBemCasado() },
    { nome: 'Bolo de Cenoura', matriz: matrizFichaSimples('Bolo de Cenoura', 'Farinha de Trigo') },
    { nome: 'Brigadeiro', matriz: matrizFichaSimples('Brigadeiro', 'Leite Condensado') },
    { nome: 'Cookie', matriz: matrizFichaSimples('Cookie', 'Farinha de Trigo') },
    { nome: 'Pudim', matriz: matrizFichaSimples('Pudim', 'Leite Condensado') },
  ];
  for (const aba of abas) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aba.matriz), aba.nome);
  }
  return wb;
}

/** Replica o caminho de `workbookParaItens` (sem File/arrayBuffer do jsdom). */
function extrairItensECatalogos(wb: XLSX.WorkBook, nomeArquivo = 'precificacao.xlsx'): {
  itens: ItemImportacao[];
  catalogos: CatalogoDetectadoFonte[];
} {
  const multiAba = (wb.SheetNames?.length ?? 0) > 1;
  const itens: ItemImportacao[] = [];
  const catalogos: CatalogoDetectadoFonte[] = [];

  for (const nomeAba of wb.SheetNames ?? []) {
    const planilha = planilhaDeAba(
      wb,
      nomeAba,
      multiAba ? `${nomeArquivo} · ${nomeAba}` : nomeArquivo,
    );
    if (!planilha) continue;

    if (abaPareceQualquerCatalogo(planilha.cabecalhos)) {
      catalogos.push({
        nomeArquivo,
        nomeAba,
        cabecalhos: [...planilha.cabecalhos],
        planilha,
        qtdLinhas: planilha.linhas.length,
      });
      continue;
    }

    if (!abaPareceTabelaFicha(planilha.cabecalhos)) continue;

    const matriz = XLSX.utils.sheet_to_json<(string | number | null)[]>(wb.Sheets[nomeAba]!, {
      header: 1,
      defval: '',
      blankrows: true,
      raw: false,
    });

    itens.push({
      id: `item-${nomeAba}`,
      nomeArquivo,
      nomeAba: multiAba ? nomeAba : undefined,
      nomeProdutoSugerido: multiAba ? nomeAba : nomeAba,
      origem: multiAba ? 'aba' : 'arquivo',
      planilha,
      interpretacaoReceita: interpretarEstruturaReceitaDaMatriz(matriz),
    });
  }

  return { itens, catalogos };
}

describe('regressão — Revisão não pode ficar vazia após Quantidade Utilizada', () => {
  it('diagnóstico: Bem-Casado continua ficha após merge de embalagens', () => {
    const planilha = planilhaDeMatriz(matrizBemCasado(), 'bem-casado.xlsx')!;
    expect(abaPareceCatalogoInsumos(planilha.cabecalhos)).toBe(false);
    expect(abaPareceCatalogoEmbalagens(planilha.cabecalhos)).toBe(false);
    expect(abaPareceTabelaFicha(planilha.cabecalhos)).toBe(true);
  });

  it('Cenário A: workbook misto chega à revisão com 5 fichas', () => {
    const wb = workbookMisto5Fichas();
    const { itens, catalogos } = extrairItensECatalogos(wb);

    expect(itens.length).toBe(5);
    expect(deveUsarFluxoFichasLote(itens)).toBe(true);

    const estrutura = analisarEstruturaWorkbook({ itensFicha: itens, catalogos });
    expect(estrutura.mistoConfirmavel).toBe(true);
    expect(estrutura.contagens.fichas).toBe(5);

    // Simula jornada: insumos primeiro → stash → retomada → mapeamento → revisão
    const stash: StashFichasPausadas = {
      itensLote: itens,
      cardsFicha: [],
      mapeamento: {},
      cabecalhosLote: [],
      correcoes: [],
      catalogosDetectados: [],
    };
    expect(estimarQuantidadeFichasNoStash(stash)).toBe(5);

    const resolvido = resolverMapeamentoParaRetomadaFichas(stash);
    expect(resolvido.mapeamentoJaExistia).toBe(false);
    expect(Object.values(resolvido.mapeamento)).toContain('quantidade');
    expect(Object.values(resolvido.mapeamento)).toContain('ingrediente');

    const insumos = [
      { id: '1', nome: 'Farinha de Trigo' },
      { id: '2', nome: 'Açúcar Refinado' },
      { id: '3', nome: 'Ovos' },
      { id: '4', nome: 'Manteiga sem Sal' },
      { id: '5', nome: 'Leite Condensado' },
      { id: '6', nome: 'Amêndoas Laminadas' },
      { id: '7', nome: 'Papel Celofane p/ Bem-Casado' },
      { id: '8', nome: 'Fita de Cetim' },
      { id: '9', nome: 'Chocolate ao Leite' },
    ];

    const { cards } = construirFichasLote(itens, {
      mapeamento: resolvido.mapeamento,
      produtos: [],
      insumos: insumos as never[],
    });

    // Ponto crítico da regressão: revisão recebia []
    expect(cards.length).toBe(5);
  });

  it('Cenário B: todas as fichas válidas → revisão NÃO fica vazia', () => {
    const wb = workbookMisto5Fichas();
    const { itens } = extrairItensECatalogos(wb);
    const { mapeamento } = sugerirMapeamentoLoteFichas(itens);
    const { cards } = construirFichasLote(itens, {
      mapeamento,
      produtos: itens.map((i, idx) => ({
        id: `p${idx}`,
        nome: i.nomeProdutoSugerido || i.nomeAba || `Produto ${idx}`,
      })),
      insumos: [
        { id: '1', nome: 'Farinha de Trigo' },
        { id: '2', nome: 'Açúcar Refinado' },
        { id: '3', nome: 'Ovos' },
        { id: '4', nome: 'Manteiga sem Sal' },
        { id: '5', nome: 'Leite Condensado' },
        { id: '6', nome: 'Amêndoas Laminadas' },
        { id: '7', nome: 'Papel Celofane p/ Bem-Casado' },
        { id: '8', nome: 'Fita de Cetim' },
      ] as never[],
    });
    expect(cards.length).toBe(5);
    expect(cards.every((c) => c.linhas.length > 0)).toBe(true);
  });

  it('Cenário C: pendentes + válidas continuam representadas', () => {
    const wb = workbookMisto5Fichas();
    const { itens } = extrairItensECatalogos(wb);
    const { mapeamento } = sugerirMapeamentoLoteFichas(itens);
    const { cards } = construirFichasLote(itens, {
      mapeamento,
      produtos: [], // todas precisarão criar produto
      insumos: [], // ingredientes ausentes
    });
    expect(cards.length).toBe(5);
    const comPendencia = cards.filter((c) => c.pendencias.length > 0);
    expect(comPendencia.length).toBeGreaterThan(0);
  });

  it('Cenário D: Bem-Casado na revisão mantém quantidades/rendimento/tempo', () => {
    const wb = workbookMisto5Fichas();
    const { itens } = extrairItensECatalogos(wb);
    const { mapeamento } = sugerirMapeamentoLoteFichas(itens);
    const { cards } = construirFichasLote(itens, {
      mapeamento,
      produtos: [],
      insumos: [
        { id: '1', nome: 'Farinha de Trigo' },
        { id: '2', nome: 'Açúcar Refinado' },
        { id: '3', nome: 'Ovos' },
        { id: '4', nome: 'Manteiga sem Sal' },
        { id: '5', nome: 'Leite Condensado' },
        { id: '6', nome: 'Amêndoas Laminadas' },
        { id: '7', nome: 'Papel Celofane p/ Bem-Casado' },
        { id: '8', nome: 'Fita de Cetim' },
      ] as never[],
    });

    const bemCasado = cards.find((c) => /bem.?casado/i.test(c.nomeProduto));
    expect(bemCasado).toBeTruthy();
    const porNome = Object.fromEntries(
      bemCasado!.linhas
        .filter((l) => l.registro)
        .map((l) => [l.registro!.nomeInsumo, l.registro!]),
    );
    expect(porNome['Farinha de Trigo']?.quantidade).toBe(500);
    expect(porNome['Açúcar Refinado']?.quantidade).toBe(200);
    expect(porNome['Ovos']?.quantidade).toBe(6);
    expect(porNome['Manteiga sem Sal']?.quantidade).toBe(250);
    expect(porNome['Leite Condensado']?.quantidade).toBe(395);
    expect(porNome['Amêndoas Laminadas']?.quantidade).toBe(100);
    expect(porNome['Papel Celofane p/ Bem-Casado']?.quantidade).toBe(60);
    expect(porNome['Fita de Cetim']?.quantidade).toBe(6);
    expect(bemCasado!.interpretacao?.rendimento?.valor).toBe(60);
    expect(bemCasado!.interpretacao?.modoProducao).toBe('lote');
    expect(bemCasado!.interpretacao?.tempoPreparoMinutos?.valor).toBe(120);
  });

  it('Cenário E: ao menos uma ficha pode Preparar importação', () => {
    const wb = workbookMisto5Fichas();
    const { itens } = extrairItensECatalogos(wb);
    const { mapeamento } = sugerirMapeamentoLoteFichas(itens);
    const { cards } = construirFichasLote(itens, {
      mapeamento,
      produtos: [],
      insumos: [
        { id: '1', nome: 'Farinha de Trigo' },
        { id: '2', nome: 'Açúcar Refinado' },
        { id: '3', nome: 'Ovos' },
        { id: '4', nome: 'Manteiga sem Sal' },
        { id: '5', nome: 'Leite Condensado' },
        { id: '6', nome: 'Amêndoas Laminadas' },
        { id: '7', nome: 'Papel Celofane p/ Bem-Casado' },
        { id: '8', nome: 'Fita de Cetim' },
      ] as never[],
    });
    const podePreparar = cards.some((c) => fichaLotePodePreparar(c, mapeamento));
    expect(cards.length).toBe(5);
    expect(podePreparar).toBe(true);
  });

  it('Cenário F: desempate Quantidade Utilizada permanece intacto no lote misto', () => {
    const wb = workbookMisto5Fichas();
    const { itens } = extrairItensECatalogos(wb);
    const { mapeamento, cabecalhosUniao } = sugerirMapeamentoLoteFichas(itens);
    expect(cabecalhosUniao).toContain('Quantidade Utilizada');
    expect(cabecalhosUniao).toContain('Quantidade');
    expect(mapeamento['Quantidade Utilizada']).toBe('quantidade');
    expect(mapeamento.Quantidade).not.toBe('quantidade');
  });

  it('estado híbrido modoLote=false + itensLote → ainda monta 5 cards (não tabela vazia)', () => {
    const wb = workbookMisto5Fichas();
    const { itens } = extrairItensECatalogos(wb);
    const { mapeamento } = sugerirMapeamentoLoteFichas(itens);
    // Mesmo com flag de lote “apagada”, a decisão de UI e a construção batem 5 fichas
    expect(
      deveExibirRevisaoFichasLote({
        modoLoteFichas: false,
        tipoId: 'fichas',
        qtdItensLote: itens.length,
        fluxoLoteElegivel: deveUsarFluxoFichasLote(itens),
      }),
    ).toBe(true);
    const { cards } = construirFichasLote(itens, {
      mapeamento,
      produtos: [],
      insumos: [],
    });
    expect(cards.length).toBe(5);
  });

  it('catálogo materializado ainda gera linhas na revisão unitária de insumos', () => {
    const wb = workbookMisto5Fichas();
    const { itens, catalogos } = extrairItensECatalogos(wb);
    const estrutura = analisarEstruturaWorkbook({ itensFicha: itens, catalogos });
    const materializada = materializarCatalogoParaImportacaoInsumos(estrutura.catalogos);
    expect(materializada).not.toBeNull();
    expect(materializada!.linhas.length).toBeGreaterThanOrEqual(15);

    const sug = sugerirMapeamentoColunas(materializada!.cabecalhos, DEFINICAO_IMPORTACAO_INSUMOS);
    const preview = construirPreVisualizacaoInsumos({
      linhas: materializada!.linhas,
      mapeamento: sug.mapeamento,
      existentes: [],
    });
    expect(preview.length).toBeGreaterThan(0);
  });

  it('planilha Bem-Casado isolada não retorna null após espelhamento', () => {
    const planilha = planilhaDeMatriz(matrizBemCasado(), 'bem-casado.xlsx');
    expect(planilha).not.toBeNull();
    expect(planilha!.linhas.length).toBeGreaterThanOrEqual(8);
  });
});
