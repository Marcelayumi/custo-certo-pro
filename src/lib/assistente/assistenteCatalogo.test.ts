import { describe, expect, it } from 'vitest';
import {
  contarNaturezasAssistente,
  deduplicarItensAssistente,
  itensResumoCardOrdenados,
  MAX_CONQUISTAS_ASSISTENTE,
  montarResumoContagensAssistente,
  priorizarConquistasAssistente,
  separarItensAssistente,
  type ConquistaAssistenteCatalogo,
  type PendenciaAssistenteCatalogo,
  type ResumoAssistenteCatalogo,
} from './assistenteCatalogo';

function item(
  partial: Partial<PendenciaAssistenteCatalogo> & Pick<PendenciaAssistenteCatalogo, 'id'>,
): PendenciaAssistenteCatalogo {
  return {
    texto: partial.id,
    tituloModal: partial.id,
    quantidade: 1,
    rotuloQuantidade: '1',
    ctaRotulo: 'Ok',
    ...partial,
  };
}

describe('assistenteCatalogo — padrão único', () => {
  it('separa pendências antes das recomendações', () => {
    const { pendencias, recomendacoes } = separarItensAssistente([
      item({ id: 'rec-1', natureza: 'recomendacao' }),
      item({ id: 'pend-1', natureza: 'pendencia' }),
      item({ id: 'rec-2', natureza: 'recomendacao' }),
      item({ id: 'pend-2' }),
    ]);
    expect(pendencias.map((p) => p.id)).toEqual(['pend-1', 'pend-2']);
    expect(recomendacoes.map((p) => p.id)).toEqual(['rec-1', 'rec-2']);
  });

  it('remove duplicidades por id', () => {
    const unicos = deduplicarItensAssistente([
      item({ id: 'a', natureza: 'pendencia', texto: 'primeiro' }),
      item({ id: 'a', natureza: 'pendencia', texto: 'duplicado' }),
      item({ id: 'b', natureza: 'recomendacao' }),
    ]);
    expect(unicos).toHaveLength(2);
    expect(unicos[0].texto).toBe('primeiro');
  });

  it('conta naturezas corretamente', () => {
    expect(
      contarNaturezasAssistente([
        item({ id: '1', natureza: 'pendencia' }),
        item({ id: '2', natureza: 'recomendacao' }),
        item({ id: '2', natureza: 'recomendacao' }),
        item({ id: '3', natureza: 'recomendacao' }),
      ]),
    ).toEqual({ pendencias: 1, recomendacoes: 2 });
  });

  it('prioriza e limita conquistas (máx. 4)', () => {
    const muitas: ConquistaAssistenteCatalogo[] = [
      { id: 'e', texto: 'E', prioridade: 50 },
      { id: 'a', texto: 'A', prioridade: 10 },
      { id: 'c', texto: 'C', prioridade: 30 },
      { id: 'b', texto: 'B', prioridade: 20 },
      { id: 'd', texto: 'D', prioridade: 40 },
      { id: 'a', texto: 'A-dup', prioridade: 5 }, // duplicata
    ];
    const out = priorizarConquistasAssistente(muitas);
    expect(out).toHaveLength(MAX_CONQUISTAS_ASSISTENTE);
    expect(out.map((c) => c.id)).toEqual(['a', 'b', 'c', 'd']);
    expect(out[0].texto).toBe('A');
  });

  it('resumo inteligente omite grupos vazios', () => {
    expect(
      montarResumoContagensAssistente({
        pendencias: 2,
        recomendacoes: 3,
        conquistas: 5,
      }),
    ).toBe('2 pendências · 3 recomendações · 5 conquistas');
    expect(
      montarResumoContagensAssistente({ pendencias: 0, recomendacoes: 1, conquistas: 0 }),
    ).toBe('1 recomendação');
    expect(
      montarResumoContagensAssistente({ pendencias: 0, recomendacoes: 0, conquistas: 2 }),
    ).toBe('2 conquistas');
    expect(
      montarResumoContagensAssistente({ pendencias: 0, recomendacoes: 0, conquistas: 0 }),
    ).toBe('');
  });

  it('ordem do card: Pendências → Recomendações → Conquistas', () => {
    const resumo: ResumoAssistenteCatalogo = {
      semantico: 'attention',
      titulo: 'Assistente Inteligente',
      mensagemPrincipal: 'test',
      pendencias: [
        item({ id: 'rec', natureza: 'recomendacao', exibirNoResumo: true }),
        item({ id: 'pend', natureza: 'pendencia', exibirNoResumo: true }),
      ],
      conquistas: [
        { id: 'c2', texto: 'C2', prioridade: 20 },
        { id: 'c1', texto: 'C1', prioridade: 10 },
      ],
    };
    const ordenado = itensResumoCardOrdenados(resumo);
    expect(ordenado.pendencias.map((p) => p.id)).toEqual(['pend']);
    expect(ordenado.recomendacoes.map((p) => p.id)).toEqual(['rec']);
    expect(ordenado.conquistas.map((c) => c.id)).toEqual(['c1', 'c2']);
  });
});
