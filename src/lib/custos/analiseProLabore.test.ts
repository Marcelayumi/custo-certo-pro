import { describe, expect, it } from 'vitest';
import { analisarProLabore, simularProLabore } from './analiseProLabore';

const base = {
  proLabore: 2_000,
  faturamento: 15_000,
  custosFixos: 4_000,
  custosVariaveis: 3_000,
  dadosCarregados: true,
  custosCompletos: true,
};

describe('analisarProLabore', () => {
  it('usa o resultado do negócio, sem analisar pelo faturamento isolado', () => {
    const analise = analisarProLabore(base);

    expect(analise.resultadoAntesProLabore).toBe(8_000);
    expect(analise.percentualResultado).toBe(25);
    expect(analise.valorDisponivelAposRetirada).toBe(6_000);
    expect(analise.classificacao).toBe('sustentavel');
  });

  it('classifica atenção entre 30% e 50% e crítico acima de 50%', () => {
    expect(analisarProLabore({ ...base, proLabore: 3_200 }).classificacao).toBe('atencao');
    expect(analisarProLabore({ ...base, proLabore: 4_800 }).classificacao).toBe(
      'nao-recomendado',
    );
  });

  it('não recomenda quando não há faturamento, custos completos ou resultado positivo', () => {
    expect(analisarProLabore({ ...base, faturamento: 0 }).classificacao).toBe(
      'dados-insuficientes',
    );
    expect(analisarProLabore({ ...base, custosCompletos: false }).classificacao).toBe(
      'dados-insuficientes',
    );
    expect(
      analisarProLabore({ ...base, faturamento: 5_000, custosFixos: 4_000, custosVariaveis: 2_000 })
        .classificacao,
    ).toBe('dados-insuficientes');
  });

  it('simula sem alterar a análise cadastrada', () => {
    const atual = analisarProLabore(base);
    const simulacao = simularProLabore(atual, 4_400);

    expect(simulacao?.percentualResultado).toBe(55);
    expect(simulacao?.valorDisponivelAposRetirada).toBe(3_600);
    expect(simulacao?.classificacao).toBe('nao-recomendado');
    expect(atual.percentualResultado).toBe(25);
  });

  it('quando a retirada supera o resultado, sinaliza que o pró-labore não está coberto', () => {
    const analise = analisarProLabore({ ...base, proLabore: 9_000 });
    expect(analise.classificacao).toBe('nao-recomendado');
    expect(analise.percentualResultado).toBe(112.5);
    expect(analise.valorDisponivelAposRetirada).toBe(-1_000);
    expect(analise.mensagem).toMatch(/não cobre integralmente o pró-labore/i);
  });
});
