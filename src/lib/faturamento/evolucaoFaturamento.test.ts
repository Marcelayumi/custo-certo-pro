import { describe, expect, it } from 'vitest';
import { montarEvolucaoFaturamento, calcularResumoEvolucao } from './evolucaoFaturamento';

describe('evolucaoFaturamento eixo mensal fixo', () => {
  it('gera um ponto para cada dia do mês, mesmo sem lançamento', () => {
    const pontos = montarEvolucaoFaturamento(
      [{ data: '2026-07-14', total: 500 }],
      500,
      new Date(2026, 6, 1),
    );

    expect(pontos).toHaveLength(31);
    expect(pontos[0].rotuloEixo).toBe('01');
    expect(pontos[13].dataIso).toBe('2026-07-14');
    expect(pontos[13].temLancamento).toBe(true);
    expect(pontos[13].faturamento).toBe(500);
    expect(pontos[0].temLancamento).toBe(false);
    expect(pontos[0].faturamento).toBe(0);
  });

  it('resumo ignora dias sem lançamento', () => {
    const pontos = montarEvolucaoFaturamento(
      [
        { data: '2026-06-01', total: 100 },
        { data: '2026-06-10', total: 300 },
      ],
      200,
      new Date(2026, 5, 1),
    );
    const resumo = calcularResumoEvolucao(pontos, 200);
    expect(resumo?.totalDias).toBe(2);
    expect(resumo?.maiorValor).toBe(300);
    expect(resumo?.menorValor).toBe(100);
  });
});
