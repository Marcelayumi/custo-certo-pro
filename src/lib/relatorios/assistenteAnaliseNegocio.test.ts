import { describe, expect, it } from 'vitest';
import type { ResumoCatalogo } from './analiseCatalogo';
import { construirAssistenteAnaliseNegocio } from './assistenteAnaliseNegocio';

function resumo(partial: Partial<ResumoCatalogo> = {}): ResumoCatalogo {
  return {
    cadastrados: 14,
    produzidos: 12,
    revenda: 2,
    comFicha: 8,
    semFicha: 6,
    precificados: 6,
    pendentes: 8,
    margemBaixa: 0,
    margemNegativa: 2,
    semCategoria: 5,
    custoDesatualizado: 6,
    prontosVenda: 4,
    percentualProntos: 28,
    produtosLucrativos: 4,
    produtosComMargem: 6,
    margemMediaCatalogo: 18,
    ...partial,
  };
}

describe('assistenteAnaliseNegocio', () => {
  it('prioriza margem negativa como crítica e lista pendências no modal', () => {
    const assistente = construirAssistenteAnaliseNegocio(resumo());
    expect(assistente.semantico).toBe('critical');
    expect(assistente.mensagemPrincipal).toContain('prejuízo');
    expect(assistente.ctaRotulo).toBe('Resolver pendências');
    expect(assistente.ctaRota).toBeNull();
    expect(assistente.pendencias.length).toBeGreaterThan(0);
    expect(assistente.pendencias.some((p) => p.id === 'margem-negativa')).toBe(true);
    expect(assistente.pendencias.every((p) => p.ctaRota && p.ctaRotulo)).toBe(true);
    expect(assistente.pendencias.find((p) => p.id === 'margem-negativa')?.ctaRotulo).toBe(
      'Revisar preços',
    );
    // Custo desatualizado não deve duplicar produtos sem ficha (6 - 6 = 0)
    expect(assistente.pendencias.some((p) => p.id === 'custo-desatualizado')).toBe(false);
    expect(assistente.orientacoes.some((o) => o.texto.includes('prejuízo'))).toBe(true);
    expect(assistente.orientacoes[0]?.semantico).toBe('critical');
  });

  it('celebra quando não há pendências', () => {
    const assistente = construirAssistenteAnaliseNegocio(
      resumo({
        semFicha: 0,
        pendentes: 0,
        margemNegativa: 0,
        semCategoria: 0,
        custoDesatualizado: 0,
        margemBaixa: 0,
        precificados: 14,
      }),
    );
    expect(assistente.semantico).toBe('positive');
    expect(assistente.mensagemPrincipal).toContain('organizado');
    expect(assistente.ctaRotulo).toBeNull();
    expect(assistente.pendencias).toEqual([]);
  });
});
