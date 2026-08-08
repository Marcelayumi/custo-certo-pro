import { describe, expect, it } from 'vitest';
import {
  classificarProjecao,
  construirAssistenteMetas,
  semanticoBarraMeta,
} from './assistenteMetas';
import type { ResultadoMetaDiaria } from './metaDiaria';

function resultado(partial: Partial<ResultadoMetaDiaria> = {}): ResultadoMetaDiaria {
  return {
    status: 'em_andamento',
    titulo: 'Meta de Hoje',
    valorPrincipal: 1000,
    metaRestante: 15000,
    metaDiariaNecessaria: 1000,
    diasRestantes: 15,
    percentualAtingido: 25,
    descricao: 'teste',
    semantico: 'attention',
    metaAtingida: false,
    ultrapassouMeta: false,
    valorUltrapassado: 0,
    ...partial,
  };
}

describe('assistenteMetas', () => {
  it('classifica projeção com estados ampliados', () => {
    expect(
      classificarProjecao({ projecaoMensal: 21000, metaMensal: 20000, temLancamentos: true }),
    ).toBe('excelente');
    expect(
      classificarProjecao({ projecaoMensal: 20000, metaMensal: 20000, temLancamentos: true }),
    ).toBe('meta-atingida');
    expect(
      classificarProjecao({ projecaoMensal: 18000, metaMensal: 20000, temLancamentos: true }),
    ).toBe('proximo');
    expect(
      classificarProjecao({ projecaoMensal: 15000, metaMensal: 20000, temLancamentos: true }),
    ).toBe('abaixo');
    expect(
      classificarProjecao({ projecaoMensal: 10000, metaMensal: 20000, temLancamentos: true }),
    ).toBe('muito-abaixo');
    expect(
      classificarProjecao({ projecaoMensal: 0, metaMensal: 20000, temLancamentos: false }),
    ).toBe('sem-dados');
  });

  it('barra segue a classificação da projeção, não só o percentual atual', () => {
    expect(semanticoBarraMeta(30, 'excelente')).toBe('positive');
    expect(semanticoBarraMeta(30, 'meta-atingida')).toBe('positive');
    expect(semanticoBarraMeta(40, 'abaixo')).toBe('attention');
    expect(semanticoBarraMeta(40, 'muito-abaixo')).toBe('critical');
    expect(semanticoBarraMeta(100)).toBe('positive');
    expect(semanticoBarraMeta(55)).toBe('attention');
    expect(semanticoBarraMeta(30)).toBe('critical');
  });

  it('mês encerrado sem atingir a meta é crítico', () => {
    const assistente = construirAssistenteMetas({
      metaMensal: 9000,
      faturamentoRealizado: 6800,
      projecaoMensal: 6800,
      diasUteisDecorridos: 26,
      diasFuncionamento: 26,
      resultadoMetaDiaria: resultado({
        status: 'periodo_encerrado',
        diasRestantes: 0,
        metaDiariaNecessaria: 0,
        metaRestante: 2200,
      }),
      mesSincronizado: true,
      temLancamentos: true,
    });

    expect(assistente?.semantico).toBe('critical');
    expect(assistente?.mensagemPrincipal).toContain('finalizado');
    expect(assistente?.orientacoes.some((o) => o.texto.includes('6.800'))).toBe(true);
    expect(assistente?.orientacoes.some((o) => o.texto.includes('precisa faturar'))).toBe(false);
    expect(assistente?.orientacoes.some((o) => o.texto.includes('Faltam'))).toBe(false);
  });

  it('mês sem meta usa tom neutro e mensagem acolhedora', () => {
    const assistente = construirAssistenteMetas({
      metaMensal: 0,
      faturamentoRealizado: 0,
      projecaoMensal: 0,
      diasUteisDecorridos: 5,
      diasFuncionamento: 20,
      resultadoMetaDiaria: resultado({ status: 'sem_meta', metaDiariaNecessaria: 0 }),
      mesSincronizado: true,
      temLancamentos: false,
    });

    expect(assistente?.semantico).toBe('neutral');
    expect(assistente?.mensagemPrincipal).toContain('Nenhuma meta foi definida para este mês');
    expect(assistente?.mensagemPrincipal).toContain('Defina uma meta para começar');
  });

  it('sem lançamentos não inventa ritmo de projeção', () => {
    const assistente = construirAssistenteMetas({
      metaMensal: 20000,
      faturamentoRealizado: 0,
      projecaoMensal: 0,
      diasUteisDecorridos: 5,
      diasFuncionamento: 20,
      resultadoMetaDiaria: resultado(),
      mesSincronizado: true,
      temLancamentos: false,
    });

    expect(assistente?.mensagemPrincipal).toContain('primeiro faturamento');
    expect(assistente?.semantico).toBe('neutral');
    expect(
      assistente?.orientacoes.some((o) => o.texto.includes('projeção será calculada')),
    ).toBe(true);
    expect(assistente?.orientacoes.some((o) => o.texto.includes('abaixo do esperado'))).toBe(
      false,
    );
    expect(assistente?.orientacoes.some((o) => o.texto.includes('Se mantiver'))).toBe(false);
  });

  it('usa "Daqui para frente" na orientação de meta diária', () => {
    const assistente = construirAssistenteMetas({
      metaMensal: 20000,
      faturamentoRealizado: 5000,
      projecaoMensal: 12000,
      diasUteisDecorridos: 8,
      diasFuncionamento: 20,
      resultadoMetaDiaria: resultado({ metaDiariaNecessaria: 1000, diasRestantes: 15 }),
      mesSincronizado: true,
      temLancamentos: true,
    });

    expect(assistente?.orientacoes.some((o) => o.texto.startsWith('Daqui para frente'))).toBe(
      true,
    );
  });

  it('celebra quando a meta já foi atingida', () => {
    const assistente = construirAssistenteMetas({
      metaMensal: 20000,
      faturamentoRealizado: 20000,
      projecaoMensal: 22000,
      diasUteisDecorridos: 18,
      diasFuncionamento: 20,
      resultadoMetaDiaria: resultado({
        status: 'meta_atingida',
        metaAtingida: true,
        metaDiariaNecessaria: 0,
        metaRestante: 0,
      }),
      mesSincronizado: true,
      temLancamentos: true,
    });

    expect(assistente?.semantico).toBe('positive');
    expect(assistente?.mensagemPrincipal).toContain('atingiu');
  });
});
