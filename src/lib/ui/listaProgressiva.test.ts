import { describe, expect, it } from 'vitest';
import {
  calcularProgressoPortfolioVenda,
  fraseResumoExecutivoPortfolio,
  type ProdutoPainelPrecificacao,
} from '@/lib/precificacao/painelPrecificacao';
import {
  calcularQuantidadeVisivelParaRevelar,
  limitarListaProgressiva,
  PASSO_LISTA_CATALOGO_PRODUTOS,
  PASSO_LISTA_INGREDIENTES,
  quantidadeProximoPasso,
  textoMostrarMaisInsumos,
  textoMostrandoInsumos,
} from './listaProgressiva';

const itens = (n: number) => Array.from({ length: n }, (_, i) => `item-${i + 1}`);

describe('listaProgressiva — ingredientes/embalagens', () => {
  it('até 6 registros não exige controle', () => {
    const resultado = limitarListaProgressiva(itens(6), false, 6, PASSO_LISTA_INGREDIENTES);
    expect(resultado.precisaControle).toBe(false);
    expect(resultado.itens).toHaveLength(6);
  });

  it('acima de 6 registros exibe apenas 6 inicialmente', () => {
    const resultado = limitarListaProgressiva(itens(10), false, 6, PASSO_LISTA_INGREDIENTES);
    expect(resultado.precisaControle).toBe(true);
    expect(resultado.itens).toHaveLength(6);
    expect(resultado.restante).toBe(4);
    expect(resultado.tudoVisivel).toBe(false);
  });

  it('expande em blocos de 6', () => {
    const passo = PASSO_LISTA_INGREDIENTES;
    expect(quantidadeProximoPasso(10, passo)).toBe(6);

    const parcial = limitarListaProgressiva(itens(14), false, 12, passo);
    expect(parcial.itens).toHaveLength(12);
    expect(parcial.restante).toBe(2);

    const completo = limitarListaProgressiva(itens(14), false, 14, passo);
    expect(completo.tudoVisivel).toBe(true);
    expect(completo.itens).toHaveLength(14);
  });

  it('recolher volta para 6 itens visíveis', () => {
    const expandido = limitarListaProgressiva(itens(14), false, 14, PASSO_LISTA_INGREDIENTES);
    expect(expandido.tudoVisivel).toBe(true);

    const recolhido = limitarListaProgressiva(itens(14), false, 6, PASSO_LISTA_INGREDIENTES);
    expect(recolhido.itens).toHaveLength(6);
    expect(recolhido.tudoVisivel).toBe(false);
  });

  it('com busca ativa exibe todos sem controle', () => {
    const resultado = limitarListaProgressiva(itens(20), true, 6, PASSO_LISTA_INGREDIENTES);
    expect(resultado.precisaControle).toBe(false);
    expect(resultado.itens).toHaveLength(20);
  });

  it('texto do botão indica quantidade restante', () => {
    expect(textoMostrarMaisInsumos(4, 'ingredientes')).toBe('▼ Mostrar mais 4 ingredientes');
    expect(textoMostrarMaisInsumos(10, 'embalagens')).toBe('▼ Mostrar mais 6 embalagens');
  });

  it('texto indicador mostra progresso da lista', () => {
    expect(textoMostrandoInsumos(6, 24, 'ingredientes')).toBe('Mostrando 6 de 24 ingredientes');
    expect(textoMostrandoInsumos(12, 24, 'embalagens')).toBe('Mostrando 12 de 24 embalagens');
  });
});

describe('listaProgressiva — catálogo de produtos', () => {
  it('usa blocos de 6 produtos na listagem principal', () => {
    const resultado = limitarListaProgressiva(itens(10), false, 6, PASSO_LISTA_CATALOGO_PRODUTOS);
    expect(resultado.precisaControle).toBe(true);
    expect(resultado.itens).toHaveLength(6);
    expect(resultado.restante).toBe(4);
  });

  it('revela produto alvo respeitando incrementos de 6', () => {
    const inicial = PASSO_LISTA_CATALOGO_PRODUTOS;
    const incremento = PASSO_LISTA_CATALOGO_PRODUTOS;

    expect(calcularQuantidadeVisivelParaRevelar(20, 2, inicial, incremento)).toBe(6);
    expect(calcularQuantidadeVisivelParaRevelar(20, 5, inicial, incremento)).toBe(6);
    expect(calcularQuantidadeVisivelParaRevelar(20, 7, inicial, incremento)).toBe(12);
    expect(calcularQuantidadeVisivelParaRevelar(20, 13, inicial, incremento)).toBe(18);
    expect(calcularQuantidadeVisivelParaRevelar(20, 19, inicial, incremento)).toBe(20);
  });
});

describe('listaProgressiva — precificação por categoria', () => {
  it('exibe 3 produtos inicialmente e expande de 3 em 3', () => {
    const passo = 3;
    const inicial = limitarListaProgressiva(itens(6), false, 3, passo);
    expect(inicial.precisaControle).toBe(true);
    expect(inicial.itens).toHaveLength(3);
    expect(inicial.restante).toBe(3);

    const expandido = limitarListaProgressiva(itens(6), false, 6, passo);
    expect(expandido.tudoVisivel).toBe(true);
    expect(expandido.itens).toHaveLength(6);
  });

  it('revela produto impactado oculto em blocos de 3', () => {
    expect(calcularQuantidadeVisivelParaRevelar(10, 4, 3, 3)).toBe(6);
    expect(calcularQuantidadeVisivelParaRevelar(10, 7, 3, 3)).toBe(9);
    expect(calcularQuantidadeVisivelParaRevelar(10, 9, 3, 3)).toBe(10);
  });
});

describe('progresso do portfólio de venda', () => {
  it('calcula percentual de produtos com ficha e preço', () => {
    const produtos = [
      { id: '1', nome: 'A', tipo: 'unitario', preco_venda: 10, temFicha: true, prioridade: 4 },
      { id: '2', nome: 'B', tipo: 'unitario', preco_venda: 0, temFicha: true, prioridade: 1 },
      { id: '3', nome: 'C', tipo: 'preparo', preco_venda: 0, temFicha: false, prioridade: 0 },
    ] as ProdutoPainelPrecificacao[];

    const progresso = calcularProgressoPortfolioVenda(produtos);
    expect(progresso.total).toBe(2);
    expect(progresso.prontos).toBe(1);
    expect(progresso.percentual).toBe(50);
    expect(fraseResumoExecutivoPortfolio(progresso)).toBe(
      'Falta 1 produto para concluir toda a precificação.',
    );
  });
});
