import { describe, expect, it } from 'vitest';
import { construirAssistenteDashboard } from '@/lib/dashboard/assistenteDashboard';
import {
  avaliarRecomendacaoMediaUnidades,
  type AvaliacaoMediaUnidades,
} from '@/lib/dashboard/recomendacaoMediaUnidades';

describe('construirAssistenteDashboard', () => {
  it('não lista pendências zeradas', () => {
    const resumo = construirAssistenteDashboard({
      produtosSemFicha: 0,
      produtosEmRisco: 0,
      recomendacaoMedia: avaliarRecomendacaoMediaUnidades({
        mediaCadastrada: 1000,
        volumesReaisMensais: [],
      }),
    });

    expect(resumo.mensagemPrincipal).toContain('organizado');
    expect(resumo.pendencias).toEqual([]);
    expect(resumo.grupos).toEqual([]);
  });

  it('exibe apenas pendências reais sem recomendação fixa de média', () => {
    const resumo = construirAssistenteDashboard({
      produtosSemFicha: 6,
      produtosEmRisco: 4,
      recomendacaoMedia: avaliarRecomendacaoMediaUnidades({
        mediaCadastrada: 1000,
        volumesReaisMensais: [],
      }),
    });

    expect(resumo.pendencias.map((p) => p.id)).toEqual(['em-risco', 'sem-ficha']);
    expect(resumo.grupos.map((g) => g.prioridade)).toEqual(['alta', 'importante']);
    expect(resumo.grupos.map((g) => g.titulo)).toEqual(['Crítico', 'Atenção']);
    expect(resumo.pendencias[0]?.texto).toContain('risco de prejuízo');
    expect(resumo.pendencias[0]?.justificativa).toContain('margem abaixo do ideal');
    expect(resumo.pendencias[1]?.justificativa).toContain('custo real');
    expect(resumo.mensagemPrincipal).toContain('prejuízo');
  });

  it('inclui média somente quando inconsistente e com justificativa', () => {
    const recomendacaoMedia: AvaliacaoMediaUnidades = avaliarRecomendacaoMediaUnidades({
      mediaCadastrada: 1000,
      volumesReaisMensais: [1400, 1500],
    });

    expect(recomendacaoMedia.estado).toBe('inconsistente');

    const resumo = construirAssistenteDashboard({
      produtosSemFicha: 0,
      produtosEmRisco: 0,
      recomendacaoMedia,
    });

    expect(resumo.pendencias).toHaveLength(1);
    expect(resumo.pendencias[0]?.id).toBe('media-vendas');
    expect(resumo.pendencias[0]?.ctaRotulo).toBe('Atualizar média');
    expect(resumo.pendencias[0]?.justificativa).toContain('1.000');
    expect(resumo.pendencias[0]?.justificativa).toContain('1.450');
  });
});
