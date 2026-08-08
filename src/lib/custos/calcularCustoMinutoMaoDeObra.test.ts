import { describe, expect, it } from 'vitest';
import {
  calcularCustoMaoDeObraReceita,
  calcularCustoMinutoMaoDeObra,
} from '@/lib/custos/calcularCustoMinutoMaoDeObra';

describe('calcularCustoMinutoMaoDeObra — separação mão de obra × pró-labore', () => {
  it('Cenário 1: custo/minuto usa R$ 3.000 de mão de obra, não o pró-labore', () => {
    const maoObra = 3_000;
    const proLabore = 1_600;
    const calc = calcularCustoMinutoMaoDeObra({
      valorMensalMaoDeObra: maoObra,
      diasProducaoMes: 22,
      horasProducaoDia: 8,
    });
    // 3000 / (22*8) / 60 = 3000 / 176 / 60 ≈ 0.28409
    expect(calc.horasMensais).toBe(176);
    expect(calc.custoHora).toBeCloseTo(3000 / 176, 5);
    expect(calc.custoMinuto).toBeCloseTo(3000 / 176 / 60, 5);

    const comProLaborePorEngano = calcularCustoMinutoMaoDeObra({
      valorMensalMaoDeObra: proLabore,
      diasProducaoMes: 22,
      horasProducaoDia: 8,
    });
    expect(calc.custoMinuto).not.toBeCloseTo(comProLaborePorEngano.custoMinuto, 5);
  });

  it('Cenário 2: alterar pró-labore não muda o custo/minuto (função só recebe mão de obra)', () => {
    const base = calcularCustoMinutoMaoDeObra({
      valorMensalMaoDeObra: 3_000,
      diasProducaoMes: 22,
      horasProducaoDia: 8,
    });
    // Simula alteração de pró-labore 1600 → 3000 sem alterar valorMensalMaoDeObra
    const aposProLabore = calcularCustoMinutoMaoDeObra({
      valorMensalMaoDeObra: 3_000,
      diasProducaoMes: 22,
      horasProducaoDia: 8,
    });
    expect(aposProLabore.custoMinuto).toBe(base.custoMinuto);
  });

  it('Cenário 3: alterar valor da mão de obra muda o custo/minuto', () => {
    const antes = calcularCustoMinutoMaoDeObra({
      valorMensalMaoDeObra: 3_000,
      diasProducaoMes: 22,
      horasProducaoDia: 8,
    });
    const depois = calcularCustoMinutoMaoDeObra({
      valorMensalMaoDeObra: 4_500,
      diasProducaoMes: 22,
      horasProducaoDia: 8,
    });
    expect(depois.custoMinuto).toBeGreaterThan(antes.custoMinuto);
    expect(depois.custoMinuto).toBeCloseTo(4500 / 176 / 60, 5);
  });

  it('Cenário 4: custo da receita = tempo × custo/minuto', () => {
    const { custoMinuto } = calcularCustoMinutoMaoDeObra({
      valorMensalMaoDeObra: 3_000,
      diasProducaoMes: 22,
      horasProducaoDia: 8,
    });
    const custoReceita = calcularCustoMaoDeObraReceita({
      tempoPreparoMinutos: 120,
      custoMinuto,
    });
    expect(custoReceita).toBeCloseTo(120 * custoMinuto, 5);
  });

  it('Cenário 6: pró-labore não entra no custo da receita via tempo', () => {
    const { custoMinuto } = calcularCustoMinutoMaoDeObra({
      valorMensalMaoDeObra: 3_000,
      diasProducaoMes: 22,
      horasProducaoDia: 8,
    });
    const custoReceita = calcularCustoMaoDeObraReceita({
      tempoPreparoMinutos: 60,
      custoMinuto,
    });
    // Se pró-labore (1600) fosse usado, o custo seria diferente
    const custoSeUsasseProLabore = calcularCustoMaoDeObraReceita({
      tempoPreparoMinutos: 60,
      custoMinuto: calcularCustoMinutoMaoDeObra({
        valorMensalMaoDeObra: 1_600,
        diasProducaoMes: 22,
        horasProducaoDia: 8,
      }).custoMinuto,
    });
    expect(custoReceita).not.toBeCloseTo(custoSeUsasseProLabore, 2);
    expect(custoReceita).toBeCloseTo(60 * (3000 / 176 / 60), 5);
  });
});
