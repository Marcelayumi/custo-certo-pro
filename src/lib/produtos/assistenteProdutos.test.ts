import { describe, expect, it } from 'vitest';
import {
  construirAssistenteProdutos,
  pendenciasResumoCard,
} from './assistenteProdutos';
import { separarItensAssistente } from '@/lib/assistente/assistenteCatalogo';

describe('construirAssistenteProdutos', () => {
  it('não lista pendências zeradas e gera conquistas do módulo', () => {
    const resumo = construirAssistenteProdutos({
      produtosEmRisco: 0,
      produtosSemFicha: 0,
      produtosSemPreco: 0,
      produtosOutros: 0,
      totalProdutos: 10,
    });

    expect(resumo.semantico).toBe('positive');
    expect(resumo.pendencias).toEqual([]);
    expect(resumo.conquistas?.map((c) => c.id)).toEqual(
      expect.arrayContaining([
        'todas-com-ficha',
        'categorias-organizadas',
        'sem-risco-prejuizo',
        'todos-com-preco',
      ]),
    );
    expect(resumo.contagemConquistas).toBe(4);
    expect(resumo.conquistas?.every((c) => c.modulo === 'produtos')).toBe(true);
    expect(resumo.mensagemPrincipal).not.toMatch(/Parabéns/i);
  });

  it('não mostra conquista de ficha quando ainda há produtos sem ficha', () => {
    const resumo = construirAssistenteProdutos({
      produtosEmRisco: 0,
      produtosSemFicha: 1,
      produtosSemPreco: 0,
      produtosOutros: 0,
      totalProdutos: 10,
    });
    expect(resumo.conquistas?.some((c) => c.id === 'todas-com-ficha')).toBe(false);
  });

  it('classifica sem-preço e Outros como recomendações do módulo Produtos', () => {
    const resumo = construirAssistenteProdutos({
      produtosEmRisco: 2,
      produtosSemFicha: 5,
      produtosSemPreco: 3,
      produtosOutros: 4,
      totalProdutos: 14,
    });

    expect(resumo.semantico).toBe('attention');
    expect(resumo.mensagemPrincipal).toContain('prejuízo');
    expect(resumo.pendencias.map((p) => p.id)).toEqual([
      'em-risco',
      'sem-ficha',
      'sem-preco',
      'outros',
    ]);

    const { pendencias, recomendacoes } = separarItensAssistente(resumo.pendencias);
    expect(pendencias.map((p) => p.id)).toEqual(['em-risco', 'sem-ficha']);
    expect(recomendacoes.map((p) => p.id)).toEqual(['sem-preco', 'outros']);

    const semPreco = resumo.pendencias.find((p) => p.id === 'sem-preco');
    expect(semPreco?.natureza).toBe('recomendacao');
    expect(semPreco?.texto).toMatch(/Preço ainda não definido/i);
    expect(semPreco?.ctaRotulo).toBe('Ir para Precificação');
    expect(semPreco?.justificativa).toBeTruthy();

    const outros = resumo.pendencias.find((p) => p.id === 'outros');
    expect(outros?.natureza).toBe('recomendacao');
    expect(outros?.exibirNoResumo).toBe(true);
    expect(outros?.ctaRotulo).toBe('Organizar categorias');

    const noCard = pendenciasResumoCard(resumo);
    expect(noCard.map((p) => p.id)).toEqual([
      'em-risco',
      'sem-ficha',
      'sem-preco',
      'outros',
    ]);
    expect(resumo.pendencias.every((p) => !!p.ctaRotulo && !!p.justificativa)).toBe(true);
  });

  it('mensagem específica quando ainda não há produtos', () => {
    const resumo = construirAssistenteProdutos({
      produtosEmRisco: 0,
      produtosSemFicha: 0,
      produtosSemPreco: 0,
      produtosOutros: 0,
      totalProdutos: 0,
    });

    expect(resumo.mensagemPrincipal).toContain('Cadastre seus produtos');
  });
});
