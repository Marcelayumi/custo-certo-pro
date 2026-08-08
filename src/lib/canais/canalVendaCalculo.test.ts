import { describe, expect, it } from 'vitest';
import {
  calcularMargemRealCanal,
  precoUtilizadoAbaixoDoSugerido,
} from './canalVendaCalculo';

describe('canalVendaCalculo', () => {
  it('detecta preço utilizado abaixo do sugerido', () => {
    expect(precoUtilizadoAbaixoDoSugerido(38.04, 36.9)).toBe(true);
    expect(precoUtilizadoAbaixoDoSugerido(38.04, 38.04)).toBe(false);
    expect(precoUtilizadoAbaixoDoSugerido(38.04, null)).toBe(false);
  });

  it('calcula margem real aproximada', () => {
    const margem = calcularMargemRealCanal(36.9, 26.27, 18, 1.5);
    expect(margem).toBeGreaterThan(0);
    expect(margem).toBeLessThan(100);
  });
});
