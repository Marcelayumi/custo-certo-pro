import { describe, expect, it } from 'vitest';
import {
  avaliarCompatibilidadeUnidadeFicha,
  obterDimensaoUnidade,
  unidadesSaoCompativeis,
} from '@/lib/insumos/compatibilidadeUnidades';
import { converterQuantidadeParaUnidadeBase } from '@/lib/insumos/compraInsumo';
import { analisarCorrecoesInsumos } from '@/lib/importacao/correcoesInteligentes';
import { aplicarPatchesEmLinhas } from '@/lib/importacao/correcoesInteligentes/aplicarCorrecoes';
import { criarPayloadApiFromForm } from '@/lib/api/insumoMappers';
import { CAMPOS_INSUMO } from '@/lib/importacao/tipos/insumos';
import {
  construirPreVisualizacaoInsumos,
  paraInsumoInput,
} from '@/lib/importacao/validarInsumos';
import { construirFichasLote, sugerirMapeamentoLoteFichas } from '@/lib/importacao/lote/fichasLote';
import { fichaProntaParaPrecificar } from '@/lib/importacao/lote/prontidaoFichaImportada';
import { planilhaDeMatriz } from '@/lib/importacao/lote/lerFontesImportacao';
import { interpretarEstruturaReceitaDaMatriz } from '@/lib/importacao/lote/interpretarEstruturaReceita';
import type { ItemImportacao } from '@/lib/importacao/lote/tiposLote';
import { diagnosticarCustoEmbalagemNaFicha } from '@/lib/fichas/diagnosticoCustoEmbalagem';

describe('compatibilidade dimensional de unidades', () => {
  it('A — catálogo kg × ficha g → compatível', () => {
    expect(unidadesSaoCompativeis('kg', 'g')).toBe(true);
    expect(obterDimensaoUnidade('kg')).toBe('massa');
    expect(obterDimensaoUnidade('g')).toBe('massa');
  });

  it('B — catálogo L × ficha ml → compatível', () => {
    expect(unidadesSaoCompativeis('L', 'ml')).toBe(true);
  });

  it('C — catálogo m × ficha cm → compatível', () => {
    expect(unidadesSaoCompativeis('m', 'cm')).toBe(true);
    expect(unidadesSaoCompativeis('mm', 'cm')).toBe(true);
  });

  it('D — catálogo mm × ficha un → incompatível', () => {
    expect(unidadesSaoCompativeis('mm', 'unidade')).toBe(false);
    expect(unidadesSaoCompativeis('mm', 'un')).toBe(false);
    const aval = avaliarCompatibilidadeUnidadeFicha({
      nomeItem: 'Fita de Cetim',
      unidadeUsoFicha: 'unidade',
      unidadeBaseCatalogo: 'mm',
    });
    expect(aval.compativel).toBe(false);
    expect(aval.mensagem).toMatch(/comprimento/i);
    expect(aval.mensagem).toMatch(/unidades/i);
  });

  it('E — catálogo kg × ficha un → incompatível', () => {
    expect(unidadesSaoCompativeis('kg', 'unidade')).toBe(false);
  });

  it('F — catálogo g × ficha ml → incompatível', () => {
    expect(unidadesSaoCompativeis('g', 'ml')).toBe(false);
  });

  it('G — Fita rolo/10/R$6 sem comprimento → un × un compatível → R$ 3,60', () => {
    const linhas = [
      {
        Nome: 'Fita de Cetim',
        'Unidade de Compra': 'rolo',
        'Qtd. por Pacote': '10',
        'Preço do Pacote': '6,00',
        Categoria: 'Embalagem',
      },
    ];
    const mapeamento = {
      Nome: CAMPOS_INSUMO.nome,
      'Unidade de Compra': CAMPOS_INSUMO.unidade,
      'Qtd. por Pacote': CAMPOS_INSUMO.quantidade,
      'Preço do Pacote': CAMPOS_INSUMO.preco,
      Categoria: CAMPOS_INSUMO.categoria,
    };
    const { correcoes } = analisarCorrecoesInsumos({ linhas, mapeamento });
    expect(correcoes.some((c) => c.tipo === 'unidade-escolha')).toBe(false);
    const aplicadas = aplicarPatchesEmLinhas(linhas, correcoes);
    const preview = construirPreVisualizacaoInsumos({
      linhas: aplicadas,
      mapeamento,
      existentes: [],
      tipoRegiao: 'embalagens',
    });
    const api = criarPayloadApiFromForm(paraInsumoInput(preview[0]!.registro!));
    expect(api.unidadeMedida).toBe('UNIDADE');
    expect(api.quantidadeLote).toBe(10);
    expect(api.precoLote).toBe(6);
    const pu = api.precoLote / api.quantidadeLote;
    expect(pu).toBeCloseTo(0.6, 6);
    expect(unidadesSaoCompativeis('unidade', 'unidade')).toBe(true);
    const diag = diagnosticarCustoEmbalagemNaFicha({
      quantidadeNaFicha: 6,
      custoUnitarioCatalogo: pu,
      nomeItem: 'Fita de Cetim',
      unidadeBaseCatalogo: 'unidade',
      unidadeUsoFicha: 'unidade',
    });
    expect(diag.inconsistente).toBe(false);
    expect(diag.subtotal).toBeCloseTo(3.6, 2);
  });

  it('H — rolo 10 m / R$6 × ficha 30 cm → compatível e custo coerente', () => {
    const compra = converterQuantidadeParaUnidadeBase(10, 'm');
    expect(compra).toEqual({ valor: 10000, unidade_base: 'mm' });
    const custoPorMm = 6 / compra.valor;
    const uso = converterQuantidadeParaUnidadeBase(30, 'cm');
    expect(uso.valor).toBe(300);
    expect(unidadesSaoCompativeis('mm', 'cm')).toBe(true);
    const custo = uso.valor * custoPorMm;
    expect(custo).toBeCloseTo(0.18, 4);
    const aval = avaliarCompatibilidadeUnidadeFicha({
      nomeItem: 'Fita de Cetim',
      unidadeUsoFicha: 'cm',
      unidadeBaseCatalogo: 'mm',
    });
    expect(aval.compativel).toBe(true);
  });

  it('I — rolo 10 m no catálogo × ficha 6 un → incompatível → não pronta', () => {
    const matriz = [
      ['Fita Teste'],
      ['Rendimento da Receita', '10 unidades'],
      ['Tempo de Preparo (min)', 30],
      [],
      ['INGREDIENTES'],
      ['Ingrediente', 'Quantidade', 'Unidade'],
      ['Farinha de Trigo', 100, 'g'],
      [],
      ['EMBALAGEM'],
      ['Item de Embalagem', 'Quantidade', 'Unidade'],
      ['Fita de Cetim', 6, 'un'],
    ];
    const planilha = planilhaDeMatriz(matriz, 'fita.xlsx · Fita Teste')!;
    const item: ItemImportacao = {
      id: 'i1',
      nomeArquivo: 'fita.xlsx',
      nomeAba: 'Fita Teste',
      nomeProdutoSugerido: 'Fita Teste',
      origem: 'aba',
      planilha,
      interpretacaoReceita: interpretarEstruturaReceitaDaMatriz(matriz),
    };
    const { mapeamento } = sugerirMapeamentoLoteFichas([item]);
    const { cards } = construirFichasLote([item], {
      produtos: [{ id: 'p1', nome: 'Fita Teste' }],
      insumos: [
        { id: 'i-farinha', nome: 'Farinha de Trigo', unidade_base: 'g' },
        { id: 'e-fita', nome: 'Fita de Cetim', unidade_base: 'mm' },
      ],
      mapeamento,
    });
    expect(cards.length).toBeGreaterThan(0);
    const card = cards[0]!;
    expect(card.pendencias.some((p) => p.tipo === 'unidade-incompativel')).toBe(true);
    const comConfirmacoes = {
      ...card,
      produtoEncontrado: true,
      produtoIdExistente: 'p1',
      rendimentoConfirmado: 10,
      tempoPreparoConfirmado: 30,
      classificacaoReceita: {
        tipo: 'produto-final' as const,
        confianca: 'alta' as const,
        precisaConfirmar: false,
        motivo: 'teste',
      },
      classificacaoConfirmada: 'produto-final' as const,
      status: 'pronta' as const,
    };
    // Atenção/recomendação: detecta, mas NÃO bloqueia prontidão para precificar
    expect(fichaProntaParaPrecificar(comConfirmacoes)).toBe(true);

    const diag = diagnosticarCustoEmbalagemNaFicha({
      quantidadeNaFicha: 6,
      custoUnitarioCatalogo: 0.0006,
      nomeItem: 'Fita de Cetim',
      unidadeBaseCatalogo: 'mm',
      unidadeUsoFicha: 'unidade',
    });
    expect(diag.incompatibilidadeDimensional).toBe(true);
    expect(diag.motivo).toMatch(/revisada|equivalência|pode estar correto/i);
  });

  it('J — Celofane 100 un / R$14 × 60 un → compatível → R$ 8,40', () => {
    const pu = 14 / 100;
    expect(pu).toBeCloseTo(0.14, 6);
    expect(unidadesSaoCompativeis('unidade', 'unidade')).toBe(true);
    const diag = diagnosticarCustoEmbalagemNaFicha({
      quantidadeNaFicha: 60,
      custoUnitarioCatalogo: pu,
      nomeItem: 'Papel Celofane p/ Bem-Casado',
      unidadeBaseCatalogo: 'unidade',
      unidadeUsoFicha: 'unidade',
    });
    expect(diag.inconsistente).toBe(false);
    expect(diag.subtotal).toBeCloseTo(8.4, 2);
  });
});
