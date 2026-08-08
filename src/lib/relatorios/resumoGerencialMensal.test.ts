import { describe, expect, it } from 'vitest';
import {
  classificarPeriodoRelatorio,
  gerarResumoGerencialMensal,
} from './resumoGerencialMensal';

describe('resumoGerencialMensal — contexto do período', () => {
  it('classifica mês futuro, atual e encerrado', () => {
    const agora = new Date(2026, 6, 14); // 14/jul/2026
    expect(classificarPeriodoRelatorio(new Date(2026, 7, 1), agora)).toBe('futuro');
    expect(classificarPeriodoRelatorio(new Date(2026, 6, 1), agora)).toBe('em_andamento');
    expect(classificarPeriodoRelatorio(new Date(2026, 5, 1), agora)).toBe('encerrado');
  });

  it('trata o último dia do mês corrente como ultimo_dia', () => {
    const agora = new Date(2026, 6, 31);
    expect(classificarPeriodoRelatorio(new Date(2026, 6, 10), agora)).toBe('ultimo_dia');
  });

  it('mês em andamento nunca usa a palavra fechou', () => {
    const resumo = gerarResumoGerencialMensal({
      mesReferencia: new Date(2026, 6, 1),
      faturamento: 5000,
      resultado: 1200,
      margem: 24,
      metaFaturamentoMensal: 9000,
      percentualMeta: 55,
      pesoCustosFixos: 20,
      classificacaoPeso: 'bom',
      diasLancados: 8,
      agora: new Date(2026, 6, 14),
    });

    expect(resumo.statusPeriodo).toBe('em_andamento');
    expect(resumo.titulo).toBe('Resumo parcial');
    expect(resumo.texto.toLowerCase()).not.toContain('fechou');
    expect(resumo.texto).toMatch(/Até o momento|Até hoje/i);
  });

  it('mês encerrado pode usar fechou', () => {
    const resumo = gerarResumoGerencialMensal({
      mesReferencia: new Date(2026, 5, 1),
      faturamento: 8000,
      resultado: 1500,
      margem: 18,
      metaFaturamentoMensal: 9000,
      percentualMeta: 88,
      pesoCustosFixos: 20,
      classificacaoPeso: 'bom',
      diasLancados: 20,
      agora: new Date(2026, 6, 14),
    });

    expect(resumo.statusPeriodo).toBe('encerrado');
    expect(resumo.titulo).toBe('Resumo do mês');
    expect(resumo.texto.toLowerCase()).toMatch(/fechou|foi um/);
  });

  it('último dia sinaliza encerramento sem usar fechou', () => {
    const resumo = gerarResumoGerencialMensal({
      mesReferencia: new Date(2026, 6, 1),
      faturamento: 7000,
      resultado: 900,
      margem: 12,
      metaFaturamentoMensal: 9000,
      percentualMeta: 77,
      pesoCustosFixos: 25,
      classificacaoPeso: 'bom',
      diasLancados: 22,
      agora: new Date(2026, 6, 31),
    });

    expect(resumo.statusPeriodo).toBe('ultimo_dia');
    expect(resumo.texto).toContain('último dia');
    expect(resumo.texto.toLowerCase()).not.toContain('fechou');
  });
});
