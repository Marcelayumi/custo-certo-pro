import { describe, expect, it } from 'vitest';
import { avaliarIndicadorPortfolio } from '@/lib/relatorios/analiseCatalogo';

describe('avaliarIndicadorPortfolio', () => {
  it('maior margem e maior lucro são sempre Excelente (positivo)', () => {
    expect(avaliarIndicadorPortfolio('maior', 'margem', 8)).toEqual({
      rotulo: 'Excelente',
      semantico: 'positive',
    });
    expect(avaliarIndicadorPortfolio('maior', 'lucro', 0.5)).toEqual({
      rotulo: 'Excelente',
      semantico: 'positive',
    });
  });

  it('menor margem nunca usa verde: Atenção ou Crítico', () => {
    expect(avaliarIndicadorPortfolio('menor', 'margem', 18.2)).toEqual({
      rotulo: 'Atenção',
      semantico: 'attention',
    });
    expect(avaliarIndicadorPortfolio('menor', 'margem', 8)).toEqual({
      rotulo: 'Crítico',
      semantico: 'critical',
    });
    expect(avaliarIndicadorPortfolio('menor', 'margem', -2)).toEqual({
      rotulo: 'Crítico',
      semantico: 'critical',
    });
  });

  it('menor lucro nunca usa verde: Atenção ou Crítico', () => {
    expect(avaliarIndicadorPortfolio('menor', 'lucro', 1.12)).toEqual({
      rotulo: 'Atenção',
      semantico: 'attention',
    });
    expect(avaliarIndicadorPortfolio('menor', 'lucro', -0.5)).toEqual({
      rotulo: 'Crítico',
      semantico: 'critical',
    });
  });
});
