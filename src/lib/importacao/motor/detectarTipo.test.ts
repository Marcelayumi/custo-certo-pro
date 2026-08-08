import { describe, expect, it } from 'vitest';
import { analisarPlanilha } from '@/lib/importacao/motor/detectarTipo';
import type { PlanilhaLida } from '@/lib/importacao/tiposImportacao';

function planilha(parcial: Partial<PlanilhaLida> & Pick<PlanilhaLida, 'cabecalhos' | 'linhas'>): PlanilhaLida {
  return {
    nomeArquivo: 'teste.xlsx',
    totalLinhasArquivo: parcial.linhas.length + 1,
    ...parcial,
  };
}

describe('Central de Importação — detecção de tipo', () => {
  it('sugere insumos para planilha com nome, preço, quantidade e unidade', () => {
    const resultado = analisarPlanilha(
      planilha({
        cabecalhos: ['Nome', 'Preço', 'Quantidade', 'Unidade', 'Categoria'],
        linhas: [
          {
            Nome: 'Farinha',
            Preço: '10',
            Quantidade: '1',
            Unidade: 'kg',
            Categoria: 'Ingrediente',
          },
        ],
      }),
    );
    expect(resultado.sugestaoAutomatica).toBe('insumos');
    expect(resultado.precisaConfirmacao).toBe(false);
  });

  it('sugere produtos para planilha com produto, categoria e preço de venda', () => {
    const resultado = analisarPlanilha(
      planilha({
        cabecalhos: ['Produto', 'Categoria', 'Preço de venda'],
        linhas: [
          { Produto: 'Bolo de Chocolate', Categoria: 'Doce', 'Preço de venda': '45' },
        ],
      }),
    );
    expect(resultado.sugestaoAutomatica).toBe('produtos');
  });

  it('sugere fichas para planilha com produto, ingrediente, quantidade e unidade', () => {
    const resultado = analisarPlanilha(
      planilha({
        cabecalhos: ['Produto', 'Ingrediente', 'Quantidade', 'Unidade'],
        linhas: [
          {
            Produto: 'Bolo Chocolate',
            Ingrediente: 'Farinha',
            Quantidade: '250',
            Unidade: 'g',
          },
        ],
      }),
    );
    expect(resultado.sugestaoAutomatica).toBe('fichas');
  });

  it('pede confirmação quando os cabeçalhos são ambíguos', () => {
    const resultado = analisarPlanilha(
      planilha({
        cabecalhos: ['Coluna A', 'Coluna B'],
        linhas: [{ 'Coluna A': 'x', 'Coluna B': 'y' }],
      }),
    );
    expect(resultado.precisaConfirmacao).toBe(true);
    expect(resultado.sugestaoAutomatica).toBeNull();
  });
});
