import { describe, expect, it } from 'vitest';
import {
  CATEGORIAS_CONHECIMENTO,
  filtrarCategoriasConhecimento,
  segmentarDestaqueBusca,
} from '@/lib/conta/centralConhecimento';

describe('filtrarCategoriasConhecimento', () => {
  it('retorna todas as categorias sem busca', () => {
    const result = filtrarCategoriasConhecimento(CATEGORIAS_CONHECIMENTO, '');
    expect(result.length).toBe(CATEGORIAS_CONHECIMENTO.length);
  });

  it('oculta categorias sem correspondência', () => {
    const porMargem = filtrarCategoriasConhecimento(CATEGORIAS_CONHECIMENTO, 'margem');
    expect(porMargem.length).toBeGreaterThan(0);
    expect(porMargem.every((c) => c.artigos.length > 0)).toBe(true);
  });
});

describe('segmentarDestaqueBusca', () => {
  it('destaca palavra completa "preço"', () => {
    const segs = segmentarDestaqueBusca('Como interpretar a sugestão de preço?', 'preço');
    expect(segs.some((s) => s.destaque && s.texto.toLowerCase() === 'preço')).toBe(true);
    expect(segs.map((s) => s.texto).join('')).toBe('Como interpretar a sugestão de preço?');
  });

  it('não destaca fragmento "pre" dentro de outras palavras', () => {
    const segs = segmentarDestaqueBusca('Como interpretar a sugestão de preço?', 'pre');
    expect(segs.every((s) => !s.destaque)).toBe(true);
  });

  it('destaca expressão completa de várias palavras', () => {
    const texto = 'Como o sistema calcula o preço recomendado?';
    const segs = segmentarDestaqueBusca(texto, 'preço recomendado');
    const destaque = segs.filter((s) => s.destaque);
    expect(destaque).toHaveLength(1);
    expect(destaque[0].texto.toLowerCase()).toBe('preço recomendado');
  });
});
