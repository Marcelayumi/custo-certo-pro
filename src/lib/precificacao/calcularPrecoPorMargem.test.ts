import { describe, expect, it } from 'vitest';
import {
  calcularMargemLiquidaDePreco,
  calcularPrecoPorMargemLiquida,
  margemLiquidaValida,
} from './calcularPrecoPorMargem';

describe('calcularPrecoPorMargemLiquida', () => {
  it('calcula preço com margem e sem taxas', () => {
    const preco = calcularPrecoPorMargemLiquida(20, 0, 0, 40);
    expect(preco).toBeCloseTo(33.3333, 4);
    const margem = calcularMargemLiquidaDePreco(preco, 20, 0, 0);
    expect(margem).toBeCloseTo(40, 2);
  });

  it('rejeita margem inválida', () => {
    expect(calcularPrecoPorMargemLiquida(20, 0, 0, 100)).toBe(0);
    expect(calcularPrecoPorMargemLiquida(20, 0, 0, -1)).toBe(0);
    expect(margemLiquidaValida(100)).toBe(false);
    expect(margemLiquidaValida(40)).toBe(true);
  });
});
