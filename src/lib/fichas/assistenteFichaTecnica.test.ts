import { describe, expect, it } from 'vitest';
import {
  calcularContagensAssistenteFicha,
  construirAssistenteFichaTecnica,
} from './assistenteFichaTecnica';
import {
  deduplicarItensAssistente,
  itensResumoCardOrdenados,
  montarResumoContagensAssistente,
  separarItensAssistente,
} from '@/lib/assistente/assistenteCatalogo';

describe('construirAssistenteFichaTecnica', () => {
  it('omite pendências zeradas e inclui progresso no assistente', () => {
    const resumo = construirAssistenteFichaTecnica({
      produtos: [
        {
          id: '1',
          tipo: 'unitario',
          temFicha: true,
          categoria: 'doce',
          possuiEmbalagem: true,
        },
        {
          id: '2',
          tipo: 'unitario',
          temFicha: true,
          categoria: 'salgado',
          possuiEmbalagem: true,
        },
      ],
    });

    expect(resumo.semantico).toBe('positive');
    expect(resumo.pendencias).toEqual([]);
    expect(resumo.contagemPendencias).toBe(0);
    expect(resumo.contagemRecomendacoes).toBe(0);
    expect(resumo.conquistas?.length).toBeGreaterThan(0);
    expect(resumo.conquistas?.some((c) => c.id === 'todas-com-ficha')).toBe(true);
    expect(resumo.conquistas?.every((c) => c.modulo === 'ficha-tecnica')).toBe(true);
    expect(resumo.progresso?.percentual).toBe(100);
    expect(resumo.progresso?.detalhe).toContain('2 de 2');
  });

  it('não gera conquista parcial (99%)', () => {
    const resumo = construirAssistenteFichaTecnica({
      produtos: [
        { id: '1', tipo: 'unitario', temFicha: true, categoria: 'doce', possuiEmbalagem: true },
        { id: '2', tipo: 'unitario', temFicha: false, categoria: 'doce' },
      ],
    });
    expect(resumo.conquistas?.some((c) => c.id === 'todas-com-ficha')).toBe(false);
  });

  it('separa pendências e recomendações na ordem correta', () => {
    const resumo = construirAssistenteFichaTecnica({
      produtos: [
        { id: 'a', tipo: 'unitario', temFicha: false, categoria: 'doce' },
        { id: 'b', tipo: 'unitario', temFicha: false, categoria: null },
        {
          id: 'c',
          tipo: 'unitario',
          temFicha: true,
          categoria: 'doce',
          possuiEmbalagem: false,
        },
        {
          id: 'd',
          tipo: 'preparo',
          temFicha: true,
          possuiEmbalagem: true,
          rendimento: 0,
          unidade_rendimento: null,
        },
        {
          id: 'e',
          tipo: 'preparo',
          temFicha: true,
          possuiEmbalagem: true,
          rendimento: 100,
          unidade_rendimento: 'g',
        },
      ],
      preparosUtilizadosIds: new Set(['e']),
    });

    expect(resumo.pendencias.map((p) => p.id)).toEqual([
      'sem-ficha',
      'sem-rendimento',
      'sem-embalagem',
      'bases-nao-utilizadas',
    ]);

    const { pendencias, recomendacoes } = separarItensAssistente(resumo.pendencias);
    expect(pendencias.map((p) => p.id)).toEqual(['sem-ficha', 'sem-rendimento']);
    expect(recomendacoes.map((p) => p.id)).toEqual([
      'sem-embalagem',
      'bases-nao-utilizadas',
    ]);
    expect(resumo.contagemPendencias).toBe(2);
    expect(resumo.contagemRecomendacoes).toBe(2);

    const noCard = itensResumoCardOrdenados(resumo);
    expect(noCard.pendencias.map((p) => p.id)).toEqual(['sem-ficha', 'sem-rendimento']);
    expect(noCard.recomendacoes.map((p) => p.id)).toEqual(['sem-embalagem']);
    expect(montarResumoContagensAssistente({
      pendencias: resumo.contagemPendencias ?? 0,
      recomendacoes: resumo.contagemRecomendacoes ?? 0,
    })).toBe('2 pendências · 2 recomendações');
    expect(resumo.mensagemPrincipal).toContain('impactar seus resultados');
    expect(resumo.progresso?.percentual).toBe(60);
    // "Outros" não pertence ao módulo Ficha Técnica
    expect(resumo.pendencias.find((p) => p.id === 'outros')).toBeUndefined();
  });

  it('classifica rendimento ausente como pendência', () => {
    const resumo = construirAssistenteFichaTecnica({
      produtos: [
        {
          id: 'd',
          tipo: 'preparo',
          temFicha: true,
          possuiEmbalagem: true,
          rendimento: 0,
          unidade_rendimento: null,
        },
      ],
    });
    const item = resumo.pendencias.find((p) => p.id === 'sem-rendimento');
    expect(item?.natureza).toBe('pendencia');
    expect(item?.severidade).toBe('critical');
    expect(resumo.contagemPendencias).toBe(1);
    expect(resumo.contagemRecomendacoes).toBe(0);
  });

  it('lista incompatibilidade de unidade como recomendação (atenção)', () => {
    const resumo = construirAssistenteFichaTecnica({
      produtos: [
        {
          id: '1',
          tipo: 'unitario',
          temFicha: true,
          categoria: 'doce',
          possuiEmbalagem: true,
          temUnidadeIncompativel: true,
        },
      ],
    });
    expect(resumo.semantico).toBe('attention');
    const pend = resumo.pendencias.find((p) => p.id === 'revisar-unidade');
    expect(pend?.natureza).toBe('recomendacao');
    expect(pend?.severidade).toBe('attention');
    expect(pend?.texto).toMatch(/Verificar unidade utilizada/i);
    expect(pend?.ctaRotulo).toBe('Abrir ficha técnica');
    expect(pend?.justificativa).toMatch(/custo.*pendente/i);
    expect(resumo.contagemPendencias).toBe(0);
    expect(resumo.contagemRecomendacoes).toBe(1);
    expect(resumo.mensagemPrincipal).toMatch(/qualidade dos dados/i);
  });

  it('não duplica itens com o mesmo id', () => {
    const resumo = construirAssistenteFichaTecnica({
      produtos: [
        {
          id: '1',
          tipo: 'unitario',
          temFicha: true,
          categoria: 'doce',
          possuiEmbalagem: false,
          temUnidadeIncompativel: true,
        },
        {
          id: '2',
          tipo: 'unitario',
          temFicha: true,
          categoria: 'doce',
          possuiEmbalagem: false,
          temUnidadeIncompativel: true,
        },
      ],
    });
    const ids = resumo.pendencias.map((p) => p.id);
    expect(ids).toEqual(deduplicarItensAssistente(resumo.pendencias).map((p) => p.id));
    expect(ids.filter((id) => id === 'revisar-unidade')).toHaveLength(1);
    expect(ids.filter((id) => id === 'sem-embalagem')).toHaveLength(1);
  });

  it('não conta bases não utilizadas sem mapa de uso', () => {
    const contagens = calcularContagensAssistenteFicha({
      produtos: [
        {
          id: 'p1',
          tipo: 'preparo',
          temFicha: true,
          possuiEmbalagem: true,
          rendimento: 50,
          unidade_rendimento: 'g',
        },
      ],
    });

    expect(contagens.basesNaoUtilizadas).toBe(0);
  });
});

describe('montarResumoContagensAssistente', () => {
  it('formata contagens de pendências e recomendações', () => {
    expect(
      montarResumoContagensAssistente({ pendencias: 3, recomendacoes: 2 }),
    ).toBe('3 pendências · 2 recomendações');
    expect(
      montarResumoContagensAssistente({ pendencias: 1, recomendacoes: 0 }),
    ).toBe('1 pendência');
    expect(
      montarResumoContagensAssistente({ pendencias: 0, recomendacoes: 1 }),
    ).toBe('1 recomendação');
  });
});
