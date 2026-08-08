import { describe, expect, it } from 'vitest';
import {
  avaliarSaudeCanal,
  calcularPrecoSugeridoCanal,
  calcularLucroUnitarioCanal,
} from './saudeCanalPrecificacao';

describe('saudeCanalPrecificacao', () => {
  it('recalcula preço sugerido com base no preço recomendado atualizado', () => {
    const sugerido = calcularPrecoSugeridoCanal(52.82, 27, 1.5);
    expect(sugerido).toBeCloseTo(74.41, 1);
  });

  it('marca revisão quando preço praticado ficou abaixo do sugerido', () => {
    const diagnostico = avaliarSaudeCanal({
      precoRecomendadoBase: 52.82,
      precoUtilizado: 68,
      custoUnitario: 30,
      taxaPercentual: 27,
      taxaFixa: 1.5,
      precoBaseReferencia: 22.98,
    });

    expect(diagnostico.status).toBe('revisao');
    expect(diagnostico.precoSugerido).toBeGreaterThan(68);
    expect(diagnostico.diferencaPreco).toBeLessThan(0);
  });

  it('marca prejuízo quando preço não cobre custo e taxas', () => {
    const lucro = calcularLucroUnitarioCanal(20, 25, 27, 1.5);
    expect(lucro).toBeLessThan(0);

    const diagnostico = avaliarSaudeCanal({
      precoRecomendadoBase: 52.82,
      precoUtilizado: 20,
      custoUnitario: 25,
      taxaPercentual: 27,
      taxaFixa: 1.5,
    });

    expect(diagnostico.status).toBe('prejuizo');
    expect(diagnostico.lucroUnitario).toBeLessThan(0);
  });

  it('não exibe histórico de margem sem referência anterior', () => {
    const diagnostico = avaliarSaudeCanal({
      precoRecomendadoBase: 52.82,
      precoUtilizado: 74.41,
      custoUnitario: 30,
      taxaPercentual: 27,
      taxaFixa: 1.5,
    });

    expect(diagnostico.temHistoricoMargem).toBe(false);
    expect(diagnostico.margemAnterior).toBeNull();
  });
});
