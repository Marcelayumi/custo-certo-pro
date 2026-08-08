import { describe, expect, it } from 'vitest';
import { avaliarRecomendacaoMediaUnidades } from '@/lib/dashboard/recomendacaoMediaUnidades';

describe('avaliarRecomendacaoMediaUnidades', () => {
  it('estado 1: sem histórico suficiente não gera recomendação', () => {
    const resultado = avaliarRecomendacaoMediaUnidades({
      mediaCadastrada: 1000,
      volumesReaisMensais: [1200],
    });

    expect(resultado.estado).toBe('sem-historico');
    expect(resultado.justificativa).toBeNull();
    expect(resultado.titulo).toBeNull();
  });

  it('estado 2: média coerente não gera CTA', () => {
    const resultado = avaliarRecomendacaoMediaUnidades({
      mediaCadastrada: 1000,
      volumesReaisMensais: [980, 1020, 1010],
    });

    expect(resultado.estado).toBe('coerente');
    expect(resultado.justificativa).toBeNull();
    expect(resultado.titulo).toBeNull();
  });

  it('estado 3: média inconsistente gera justificativa completa', () => {
    const resultado = avaliarRecomendacaoMediaUnidades({
      mediaCadastrada: 1000,
      volumesReaisMensais: [1400, 1500],
    });

    expect(resultado.estado).toBe('inconsistente');
    expect(resultado.titulo).toBeTruthy();
    expect(resultado.justificativa).toContain('média cadastrada');
    expect(resultado.justificativa).toContain('média real');
    expect(resultado.justificativa).toContain('custo fixo por unidade');
  });
});
