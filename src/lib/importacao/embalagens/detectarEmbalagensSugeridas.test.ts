import { describe, expect, it } from 'vitest';
import {
  avaliarDuvidaEmbalagem,
  detectarEmbalagensSugeridas,
} from '@/lib/importacao/embalagens/detectarEmbalagensSugeridas';
import {
  deduplicarPalavras,
  PALAVRAS_EMBALAGEM_SUGERIDAS,
} from '@/lib/importacao/embalagens/preferenciaPalavrasEmbalagem';

describe('detectarEmbalagensSugeridas', () => {
  it('sugere itens que contêm a palavra ensinada', () => {
    const r = detectarEmbalagensSugeridas({
      palavras: ['Pote'],
      nomes: ['Pote 250 ml', 'Pote transparente', 'Farinha de Trigo', 'Pote 500 ml'],
    });
    expect(r.map((c) => c.nome)).toEqual([
      'Pote 250 ml',
      'Pote 500 ml',
      'Pote transparente',
    ]);
  });

  it('sugere por marca personalizada', () => {
    const r = detectarEmbalagensSugeridas({
      palavras: ['Galvanotek'],
      nomes: ['Galvanotek G670', 'Tampa Galvanotek', 'Farinha'],
    });
    expect(r).toHaveLength(2);
    expect(r.every((c) => c.palavraMatch === 'Galvanotek')).toBe(true);
  });

  it('marca como duvidoso caixa de leite / saco de farinha', () => {
    expect(avaliarDuvidaEmbalagem('Caixa de leite condensado', 'Caixa').duvidoso).toBe(true);
    expect(avaliarDuvidaEmbalagem('Saco de farinha', 'Saco').duvidoso).toBe(true);
    expect(avaliarDuvidaEmbalagem('Caixa para bolo', 'Caixa').duvidoso).toBe(false);
    expect(avaliarDuvidaEmbalagem('Saco plástico', 'Saco').duvidoso).toBe(false);
  });

  it('não confunde saco com sacola', () => {
    const r = detectarEmbalagensSugeridas({
      palavras: ['Saco'],
      nomes: ['Saco plástico', 'Sacola kraft', 'Saco de farinha'],
    });
    expect(r.map((c) => c.nome).sort()).toEqual(['Saco de farinha', 'Saco plástico'].sort());
  });

  it('não assume automaticamente — só sugere', () => {
    const r = detectarEmbalagensSugeridas({
      palavras: ['Caixa'],
      nomes: ['Caixa Kraft', 'Caixa de leite condensado'],
    });
    expect(r).toHaveLength(2);
    expect(r.find((c) => c.nome.includes('Kraft'))?.duvidoso).toBe(false);
    expect(r.find((c) => c.nome.includes('leite'))?.duvidoso).toBe(true);
  });
});

describe('preferenciaPalavrasEmbalagem', () => {
  it('deduplica palavras ignorando acento/caixa', () => {
    expect(deduplicarPalavras(['Pote', 'pote', ' POTE ', 'Tampa'])).toEqual(['Pote', 'Tampa']);
  });

  it('mantém lista de sugestões padrão não vazia', () => {
    expect(PALAVRAS_EMBALAGEM_SUGERIDAS.length).toBeGreaterThan(10);
  });
});
