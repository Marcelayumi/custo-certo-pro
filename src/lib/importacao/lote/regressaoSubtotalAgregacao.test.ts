import { describe, expect, it } from 'vitest';
import { linhaPareceAgregacaoResumo } from '@/lib/importacao/lote/linhaAgregacaoResumo';
import { construirFichasLote, sugerirMapeamentoLoteFichas } from '@/lib/importacao/lote/fichasLote';
import { planilhaDeMatriz } from '@/lib/importacao/lote/lerFontesImportacao';
import { interpretarEstruturaReceitaDaMatriz } from '@/lib/importacao/lote/interpretarEstruturaReceita';
import type { ItemImportacao } from '@/lib/importacao/lote/tiposLote';

const SUBTOTAIS = [
  'Subtotal',
  'Subtotal Ingredientes',
  'Subtotal Ingredientes (CMV)',
  'Subtotal Embalagem',
  'Subtotal Custos Indiretos',
  'Total',
  'Custo Total',
  'Resumo e Preço de Venda',
];

describe('linhaPareceAgregacaoResumo', () => {
  it.each(SUBTOTAIS)('reconhece "%s" como agregação', (texto) => {
    expect(linhaPareceAgregacaoResumo(texto)).toBe(true);
  });

  it('ignora variações de maiúsculas, acentos e espaços', () => {
    expect(linhaPareceAgregacaoResumo('  SUBTOTAL EMBALAGEM  ')).toBe(true);
    expect(linhaPareceAgregacaoResumo('custo total')).toBe(true);
    expect(linhaPareceAgregacaoResumo('Resumo e Preço de Venda')).toBe(true);
  });

  it('não marca ingredientes reais', () => {
    expect(linhaPareceAgregacaoResumo('Farinha')).toBe(false);
    expect(linhaPareceAgregacaoResumo('Papel Celofane')).toBe(false);
    expect(linhaPareceAgregacaoResumo('Ganache')).toBe(false);
  });
});

describe('subtotais não viram itens da ficha', () => {
  function matrizComSubtotais(): unknown[][] {
    return [
      ['Bem-Casado'],
      ['Rendimento da Receita', '60 unidades'],
      [],
      ['INGREDIENTES'],
      ['Ingrediente', 'Quantidade Utilizada', 'Unidade'],
      ['Farinha', 500, 'g'],
      ['Subtotal Ingredientes (CMV)', 18.6, ''],
      [],
      ['EMBALAGEM'],
      ['Item de Embalagem', 'Quantidade', 'Unidade'],
      ['Papel Celofane', 60, 'un'],
      ['Subtotal Embalagem', 12, ''],
      ['Custo Total', 30, ''],
    ];
  }

  it('não inclui Subtotal Embalagem / Totais como ingrediente ou embalagem', () => {
    const matriz = matrizComSubtotais();
    const planilha = planilhaDeMatriz(matriz, 'teste.xlsx')!;
    const nomes = planilha.linhas.map((l) => {
      const ing = l.Ingrediente || l['Item de Embalagem'] || '';
      return String(ing);
    });
    for (const s of SUBTOTAIS) {
      expect(nomes.some((n) => linhaPareceAgregacaoResumo(n))).toBe(false);
      expect(nomes).not.toContain(s);
    }

    const item: ItemImportacao = {
      id: '1',
      nomeArquivo: 'teste.xlsx',
      nomeAba: 'Bem-Casado',
      nomeProdutoSugerido: 'Bem-Casado',
      planilha,
      origem: 'aba',
      interpretacaoReceita: interpretarEstruturaReceitaDaMatriz(matriz),
    };
    const { mapeamento } = sugerirMapeamentoLoteFichas([item]);
    const { cards } = construirFichasLote([item], {
      produtos: [],
      insumos: [],
      mapeamento,
    });
    const card = cards.find((c) => /bem.?casado/i.test(c.nomeProduto));
    expect(card).toBeTruthy();
    const nomesItens = card!.linhas.map(
      (l) => l.registro?.nomeInsumo || l.insumoAusenteNome || '',
    );
    expect(nomesItens.some((n) => linhaPareceAgregacaoResumo(n))).toBe(false);
    expect(nomesItens).toContain('Farinha');
    expect(nomesItens).toContain('Papel Celofane');
  });
});
