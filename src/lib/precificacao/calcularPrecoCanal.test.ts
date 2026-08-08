import { describe, expect, it } from 'vitest';
import { calcularPrecoCanalSugerido, formatarTaxaCanal } from './calcularPrecoCanal';

describe('calcularPrecoCanalSugerido', () => {
  it('calcula o exemplo documentado', () => {
    const resultado = calcularPrecoCanalSugerido(26, 18, 1.5);
    expect(resultado).toBeCloseTo(33.5366, 4);
  });

  it('sem taxas retorna o preço base', () => {
    expect(calcularPrecoCanalSugerido(26, 0, 0)).toBe(26);
  });
});

describe('formatarTaxaCanal', () => {
  it('formata taxa percentual e fixa', () => {
    expect(formatarTaxaCanal(18, 1.5)).toContain('18');
    expect(formatarTaxaCanal(18, 1.5)).toContain('1,50');
  });

  it('indica ausência de taxa', () => {
    expect(formatarTaxaCanal(0, 0)).toBe('Sem taxa');
  });
});
