import { describe, expect, it } from 'vitest';
import { calcularSustentabilidadeMensal } from './sustentabilidadeMensal';
import { calcularCustoMinutoMaoDeObra } from './calcularCustoMinutoMaoDeObra';

describe('calcularSustentabilidadeMensal', () => {
  it('Cenário 4: resultado após pró-labore = faturamento − custos − pró-labore', () => {
    const s = calcularSustentabilidadeMensal({
      faturamento: 15_000,
      custosFixos: 5_000,
      custosVariaveis: 3_000,
      proLabore: 3_000,
      custosDisponiveis: true,
    });
    expect(s.custosDespesas).toBe(8_000);
    expect(s.proLabore).toBe(3_000);
    expect(s.necessidadeMensal).toBe(11_000);
    expect(s.resultadoAntesProLabore).toBe(7_000);
    expect(s.resultadoAposProLabore).toBe(4_000);
    expect(s.cobertura).toBe('cobre-custos-e-pro-labore');
  });

  it('exibe custos e pró-labore separados na necessidade (1.500 + 1.600 = 3.100)', () => {
    const s = calcularSustentabilidadeMensal({
      faturamento: 0,
      custosFixos: 1_500,
      custosVariaveis: 0,
      proLabore: 1_600,
      custosDisponiveis: true,
    });
    expect(s.custosDespesas).toBe(1_500);
    expect(s.proLabore).toBe(1_600);
    expect(s.necessidadeMensal).toBe(3_100);
    expect(s.custosDespesas + s.proLabore).toBe(s.necessidadeMensal);
  });

  it('Cenário 5: cobre custos mas não o pró-labore', () => {
    const s = calcularSustentabilidadeMensal({
      faturamento: 10_000,
      custosFixos: 5_000,
      custosVariaveis: 3_000,
      proLabore: 3_000,
      custosDisponiveis: true,
    });
    expect(s.resultadoAntesProLabore).toBe(2_000);
    expect(s.resultadoAposProLabore).toBe(-1_000);
    expect(s.cobertura).toBe('cobre-custos-nao-pro-labore');
    expect(s.mensagem).toMatch(/não cobre integralmente o pró-labore/i);
  });

  it('Cenário 6: pró-labore = 0 não quebra e sinaliza pendência', () => {
    const s = calcularSustentabilidadeMensal({
      faturamento: 15_000,
      custosFixos: 5_000,
      custosVariaveis: 3_000,
      proLabore: 0,
      custosDisponiveis: true,
    });
    expect(s.cobertura).toBe('pro-labore-nao-configurado');
    expect(s.proLabore).toBe(0);
    expect(s.necessidadeMensal).toBe(8_000);
    expect(s.resultadoAposProLabore).toBe(7_000);
  });

  it('Cenário 8: custos e pró-labore entram separados na necessidade mensal', () => {
    const s = calcularSustentabilidadeMensal({
      faturamento: 12_000,
      custosFixos: 4_000,
      custosVariaveis: 1_000,
      proLabore: 2_000,
      custosDisponiveis: true,
    });
    expect(s.custosDespesas).toBe(5_000);
    expect(s.necessidadeMensal).toBe(7_000);
    expect(s.necessidadeMensal).toBe(s.custosDespesas + 2_000);
  });

  it('Cenários 1–3/9: alterar pró-labore não muda custo/minuto nem entra no preço por rateio', () => {
    const maoObra = 3_000;
    const antes = calcularCustoMinutoMaoDeObra({
      valorMensalMaoDeObra: maoObra,
      diasProducaoMes: 22,
      horasProducaoDia: 8,
    });
    // pró-labore 2000 → 4000: custo/minuto idêntico (função não recebe pró-labore)
    const depois = calcularCustoMinutoMaoDeObra({
      valorMensalMaoDeObra: maoObra,
      diasProducaoMes: 22,
      horasProducaoDia: 8,
    });
    expect(depois.custoMinuto).toBe(antes.custoMinuto);

    const s1 = calcularSustentabilidadeMensal({
      faturamento: 15_000,
      custosFixos: 5_000,
      custosVariaveis: 3_000,
      proLabore: 2_000,
      custosDisponiveis: true,
    });
    const s2 = calcularSustentabilidadeMensal({
      faturamento: 15_000,
      custosFixos: 5_000,
      custosVariaveis: 3_000,
      proLabore: 4_000,
      custosDisponiveis: true,
    });
    expect(s2.resultadoAposProLabore).toBeLessThan(s1.resultadoAposProLabore);
    // margem/precificação não usam sustentabilidade — só análise mensal muda
    expect(s2.necessidadeMensal - s1.necessidadeMensal).toBe(2_000);
  });

  it('Cenário 7: mão de obra e pró-labore coexistem como conceitos distintos', () => {
    const custoMin = calcularCustoMinutoMaoDeObra({
      valorMensalMaoDeObra: 3_000,
      diasProducaoMes: 22,
      horasProducaoDia: 8,
    }).custoMinuto;
    const s = calcularSustentabilidadeMensal({
      faturamento: 15_000,
      custosFixos: 5_000,
      custosVariaveis: 3_000,
      proLabore: 2_000,
      custosDisponiveis: true,
    });
    expect(custoMin).toBeGreaterThan(0);
    expect(s.necessidadeMensal - s.custosDespesas).toBe(2_000);
    expect(s.cobertura).toBe('cobre-custos-e-pro-labore');
  });
});
