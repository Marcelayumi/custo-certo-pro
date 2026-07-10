import { describe, expect, it } from 'vitest';
import { calcularMetaDiaria } from './metaDiaria';

const mesAtual = new Date(2026, 6, 10);
const agora = new Date(2026, 6, 10);

function entrada(partial: Partial<Parameters<typeof calcularMetaDiaria>[0]>) {
  return {
    metaMensal: 5000,
    diasFuncionamento: 22,
    faturamentoRealizado: 0,
    diasUteisDecorridos: 8,
    diasUteisRestantes: 22,
    mesReferencia: mesAtual,
    agora,
    ...partial,
  };
}

describe('metaDiaria', () => {
  it('calcula meta diária com faturamento zero e 22 dias restantes', () => {
    const r = calcularMetaDiaria(entrada({}));
    expect(r.status).toBe('em_andamento');
    expect(r.metaRestante).toBe(5000);
    expect(r.metaDiariaNecessaria).toBeCloseTo(5000 / 22, 5);
    expect(r.valorPrincipal).toBeCloseTo(5000 / 22, 5);
  });

  it('calcula meta diária com faturamento parcial', () => {
    const r = calcularMetaDiaria(
      entrada({ faturamentoRealizado: 1000, diasUteisRestantes: 20 }),
    );
    expect(r.metaRestante).toBe(4000);
    expect(r.metaDiariaNecessaria).toBe(200);
  });

  it('identifica meta já atingida', () => {
    const r = calcularMetaDiaria(entrada({ faturamentoRealizado: 5000 }));
    expect(r.status).toBe('meta_atingida');
    expect(r.metaAtingida).toBe(true);
    expect(r.valorPrincipal).toBe(100);
    expect(r.metaDiariaNecessaria).toBe(0);
  });

  it('identifica meta ultrapassada', () => {
    const r = calcularMetaDiaria(entrada({ faturamentoRealizado: 5500 }));
    expect(r.status).toBe('meta_ultrapassada');
    expect(r.ultrapassouMeta).toBe(true);
    expect(r.valorUltrapassado).toBe(500);
  });

  it('retorna sem meta quando meta mensal não está configurada', () => {
    const r = calcularMetaDiaria(entrada({ metaMensal: 0 }));
    expect(r.status).toBe('sem_meta');
    expect(r.valorPrincipal).toBeNull();
  });

  it('retorna sem dias quando dias trabalhados não estão configurados', () => {
    const r = calcularMetaDiaria(entrada({ diasFuncionamento: 0 }));
    expect(r.status).toBe('sem_dias');
    expect(r.valorPrincipal).toBeNull();
  });

  it('não divide por zero quando não há dias restantes', () => {
    const r = calcularMetaDiaria(entrada({ diasUteisRestantes: 0 }));
    expect(r.status).toBe('periodo_encerrado');
    expect(r.metaDiariaNecessaria).toBe(0);
    expect(Number.isFinite(r.metaDiariaNecessaria)).toBe(true);
  });

  it('informa período encerrado sem atingir a meta', () => {
    const r = calcularMetaDiaria(
      entrada({
        faturamentoRealizado: 2000,
        diasUteisRestantes: 0,
        mesReferencia: new Date(2026, 5, 1),
        agora: new Date(2026, 6, 10),
      }),
    );
    expect(r.status).toBe('periodo_encerrado');
    expect(r.mensagem).toContain('encerrado');
  });

  it('suporta valores decimais', () => {
    const r = calcularMetaDiaria(
      entrada({
        metaMensal: 5000.5,
        faturamentoRealizado: 1234.75,
        diasUteisRestantes: 17,
      }),
    );
    expect(r.metaRestante).toBeCloseTo(3765.75, 2);
    expect(r.metaDiariaNecessaria).toBeCloseTo(3765.75 / 17, 5);
  });

  it('nunca retorna valores negativos nos campos principais', () => {
    const r = calcularMetaDiaria(
      entrada({ faturamentoRealizado: -100, metaMensal: -50, diasUteisRestantes: -3 }),
    );
    expect(r.metaRestante).toBeGreaterThanOrEqual(0);
    expect(r.metaDiariaNecessaria).toBeGreaterThanOrEqual(0);
    expect(r.percentualAtingido).toBeGreaterThanOrEqual(0);
    expect(r.valorUltrapassado).toBeGreaterThanOrEqual(0);
  });

  it('mantém meta diária finita mesmo com entradas extremas', () => {
    const r = calcularMetaDiaria(entrada({ diasUteisRestantes: 1, faturamentoRealizado: 4999 }));
    expect(r.metaDiariaNecessaria).toBe(1);
    expect(Number.isFinite(r.metaDiariaNecessaria)).toBe(true);
  });
});
