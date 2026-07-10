import { describe, expect, it } from 'vitest';
import { calcularMediaEProjecao, diasUteisDecorridosNoMes } from './projecaoFaturamento';

describe('projecaoFaturamento', () => {
  it('distribui dias úteis proporcionalmente ao calendário', () => {
    const mes = new Date(2026, 3, 1);
    const referencia = new Date(2026, 3, 10);

    expect(diasUteisDecorridosNoMes(mes, 26, referencia)).toBe(8);
  });

  it('calcula média e projeção com dias úteis decorridos', () => {
    const mes = new Date(2026, 3, 1);
    const referencia = new Date(2026, 3, 10);

    const resultado = calcularMediaEProjecao(1954, mes, 26, referencia);

    expect(resultado.diasUteisDecorridos).toBe(8);
    expect(resultado.mediaDiaria).toBeCloseTo(244.25, 2);
    expect(resultado.projecaoMensal).toBeCloseTo(6350.5, 1);
  });

  it('sem faturamento mantém projeção zerada', () => {
    const mes = new Date(2026, 3, 1);
    const referencia = new Date(2026, 3, 10);

    const resultado = calcularMediaEProjecao(0, mes, 26, referencia);

    expect(resultado.mediaDiaria).toBe(0);
    expect(resultado.projecaoMensal).toBe(0);
  });
});
