import { describe, expect, it } from 'vitest';
import { calcularSustentabilidadeMensal } from '@/lib/custos/sustentabilidadeMensal';
import { rotuloProLaboreSustentabilidade } from '@/components/faturamento/PainelSustentabilidadeMensal';
import { formatarMoeda } from '@/lib/formatters';

describe('PainelSustentabilidadeMensal — apresentação', () => {
  it('mantém os quatro indicadores com pró-labore explícito e separado', () => {
    const analise = calcularSustentabilidadeMensal({
      faturamento: 0,
      custosFixos: 1_500,
      custosVariaveis: 0,
      proLabore: 1_600,
      custosDisponiveis: true,
    });

    expect(analise.custosDespesas).toBe(1_500);
    expect(analise.proLabore).toBe(1_600);
    expect(analise.necessidadeMensal).toBe(3_100);
    expect(analise.resultadoAposProLabore).toBe(-3_100);
    expect(rotuloProLaboreSustentabilidade(analise)).toBe(formatarMoeda(1_600));
    expect(analise.custosDespesas).not.toBe(analise.proLabore);
  });

  it('pró-labore não configurado mostra “Não configurado”, sem R$ 0,00 enganoso', () => {
    const analise = calcularSustentabilidadeMensal({
      faturamento: 10_000,
      custosFixos: 1_500,
      custosVariaveis: 0,
      proLabore: 0,
      custosDisponiveis: true,
    });

    expect(analise.cobertura).toBe('pro-labore-nao-configurado');
    expect(rotuloProLaboreSustentabilidade(analise)).toBe('Não configurado');
    expect(rotuloProLaboreSustentabilidade(analise)).not.toMatch(/R\$\s*0/);
  });
});
