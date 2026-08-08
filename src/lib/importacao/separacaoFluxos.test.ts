import { describe, expect, it } from 'vitest';
import { analisarPlanilha } from '@/lib/importacao/motor/detectarTipo';
import {
  abaPareceCatalogoInsumos,
  abaPareceTabelaFicha,
  deveUsarFluxoFichasLote,
} from '@/lib/importacao/lote/lerFontesImportacao';
import { construirPreVisualizacaoInsumos } from '@/lib/importacao/validarInsumos';
import { CAMPOS_INSUMO } from '@/lib/importacao/tipos/insumos';
import { normalizarTexto } from '@/lib/importacao/texto';
import type { PlanilhaLida } from '@/lib/importacao/tiposImportacao';
import type { ItemImportacao } from '@/lib/importacao/lote/tiposLote';

function planilha(
  cabecalhos: string[],
  nomeArquivo = 'Planilha_Teste_Reutilizacao_Ingredientes (1).xlsx',
): PlanilhaLida {
  const linha: Record<string, string> = {};
  cabecalhos.forEach((c, i) => {
    linha[c] = ['Farinha de Trigo', '10', '1000', 'g'][i] ?? 'x';
  });
  return {
    nomeArquivo,
    cabecalhos,
    linhas: [linha],
    totalLinhasArquivo: 2,
  };
}

function itemDe(cabecalhos: string[]): ItemImportacao {
  const p = planilha(cabecalhos);
  return {
    id: '1',
    nomeArquivo: p.nomeArquivo,
    nomeProdutoSugerido: '',
    origem: 'arquivo',
    planilha: p,
  };
}

describe('separação de fluxos — causa raiz Nome≠Produto', () => {
  it('coluna Nome NÃO é tratada como Produto', () => {
    expect(abaPareceCatalogoInsumos(['Nome', 'Preço', 'Quantidade', 'Unidade'])).toBe(true);
    expect(abaPareceTabelaFicha(['Nome', 'Preço', 'Quantidade', 'Unidade'])).toBe(false);
    expect(deveUsarFluxoFichasLote([itemDe(['Nome', 'Preço', 'Quantidade', 'Unidade'])])).toBe(
      false,
    );
  });

  it('Nome + Custo (sem chamar de Preço) ainda é catálogo de ingredientes', () => {
    expect(abaPareceCatalogoInsumos(['Nome', 'Custo', 'Quantidade', 'Unidade'])).toBe(true);
    expect(abaPareceTabelaFicha(['Nome', 'Custo', 'Quantidade', 'Unidade'])).toBe(false);
    expect(deveUsarFluxoFichasLote([itemDe(['Nome', 'Custo', 'Quantidade', 'Unidade'])])).toBe(
      false,
    );
  });

  it('Ingrediente + Preço é insumos, não ficha (sem empate)', () => {
    expect(abaPareceCatalogoInsumos(['Ingrediente', 'Preço', 'Quantidade', 'Unidade'])).toBe(true);
    const analise = analisarPlanilha(planilha(['Ingrediente', 'Preço', 'Quantidade', 'Unidade']));
    expect(analise.sugestaoAutomatica).toBe('insumos');
    expect(analise.precisaConfirmacao).toBe(false);
  });

  it('Produto + Ingrediente continua sendo ficha', () => {
    expect(
      abaPareceTabelaFicha(['Produto', 'Ingrediente', 'Quantidade', 'Unidade']),
    ).toBe(true);
    expect(abaPareceCatalogoInsumos(['Produto', 'Ingrediente', 'Quantidade', 'Unidade'])).toBe(
      false,
    );
  });

  it('normalização equaliza Farinha de Trigo em variantes', () => {
    const variantes = [
      'Farinha de Trigo',
      'farinha de trigo',
      ' FARINHA DE TRIGO ',
      'farinha   de   trigo',
      'Farinha de Trígo',
    ];
    const base = normalizarTexto(variantes[0]);
    for (const v of variantes) {
      expect(normalizarTexto(v)).toBe(base);
    }
  });

  it('reutiliza Farinha de Trigo existente na pré-visualização', () => {
    const linhas = construirPreVisualizacaoInsumos({
      linhas: [
        {
          Nome: 'Farinha de Trigo',
          Preço: '12',
          Quantidade: '1000',
          Unidade: 'g',
        },
        {
          Nome: 'Cacau Alcalino',
          Preço: '40',
          Quantidade: '500',
          Unidade: 'g',
        },
      ],
      mapeamento: {
        Nome: CAMPOS_INSUMO.nome,
        Preço: CAMPOS_INSUMO.preco,
        Quantidade: CAMPOS_INSUMO.quantidade,
        Unidade: CAMPOS_INSUMO.unidade,
      },
      existentes: [
        { id: '1', nome: 'Farinha de Trigo', categoria: 'ingrediente' },
        { id: '2', nome: 'Açúcar Refinado', categoria: 'ingrediente' },
      ],
    });

    expect(linhas).toHaveLength(2);
    expect(linhas[0].status).toBe('duplicado');
    expect(linhas[0].duplicadoIdExistente).toBe('1');
    expect(linhas[0].decisaoDuplicado).toBe('atualizar'); // reutilizar
    expect(linhas[1].status).toBe('ok');
    expect(linhas[1].duplicadoIdExistente).toBeUndefined();
  });
});
