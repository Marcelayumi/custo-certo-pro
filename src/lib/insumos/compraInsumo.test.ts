import { describe, expect, it } from 'vitest';
import {
  converterQuantidadeEntreUnidadesCompra,
  converterQuantidadeParaUnidadeBase,
  formatarQuantidadeCompraCard,
} from './compraInsumo';
import { calcularCustoUnitario } from '@/lib/formatters';

describe('formatarQuantidadeCompraCard', () => {
  it('exibe quilos quando aplicável', () => {
    expect(formatarQuantidadeCompraCard(1000, 'g')).toBe('1 kg');
  });

  it('exibe gramas quando não é múltiplo de kg', () => {
    expect(formatarQuantidadeCompraCard(500, 'g')).toBe('500 g');
  });

  it('exibe mililitros', () => {
    expect(formatarQuantidadeCompraCard(500, 'ml')).toBe('500 ml');
  });

  it('exibe litros quando aplicável', () => {
    expect(formatarQuantidadeCompraCard(1000, 'ml')).toBe('1 L');
  });

  it('exibe unidades', () => {
    expect(formatarQuantidadeCompraCard(100, 'unidade')).toBe('100 un');
  });

  it('exibe metros a partir de mm', () => {
    expect(formatarQuantidadeCompraCard(10000, 'mm')).toBe('10 m');
  });
});

describe('comprimento — conversão e custo', () => {
  it('converte m/cm/mm para base mm', () => {
    expect(converterQuantidadeParaUnidadeBase(10, 'm')).toEqual({
      valor: 10000,
      unidade_base: 'mm',
    });
    expect(converterQuantidadeParaUnidadeBase(30, 'cm')).toEqual({
      valor: 300,
      unidade_base: 'mm',
    });
    expect(converterQuantidadeParaUnidadeBase(50, 'mm')).toEqual({
      valor: 50,
      unidade_base: 'mm',
    });
  });

  it('Cenário 11: 30 cm de compra 10 m / R$ 6,00 ≈ R$ 0,18', () => {
    const compra = converterQuantidadeParaUnidadeBase(10, 'm');
    const custoPorMm = calcularCustoUnitario(6, compra.valor);
    const uso = converterQuantidadeParaUnidadeBase(30, 'cm');
    const custo = uso.valor * custoPorMm;
    expect(custo).toBeCloseTo(0.18, 5);
  });

  it('Cenário 12: kg → m é rejeitado', () => {
    expect(converterQuantidadeEntreUnidadesCompra(1, 'kg', 'm')).toBeNull();
    expect(converterQuantidadeEntreUnidadesCompra(1, 'L', 'cm')).toBeNull();
    expect(converterQuantidadeEntreUnidadesCompra(1, 'unidade', 'm')).toBeNull();
  });

  it('converte m ↔ cm ↔ mm na mesma dimensão', () => {
    expect(converterQuantidadeEntreUnidadesCompra(1, 'm', 'cm')).toBe(100);
    expect(converterQuantidadeEntreUnidadesCompra(1, 'cm', 'mm')).toBe(10);
    expect(converterQuantidadeEntreUnidadesCompra(1, 'm', 'mm')).toBe(1000);
  });
});
