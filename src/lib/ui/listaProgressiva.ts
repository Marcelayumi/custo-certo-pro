/** Incremento padrão para listas de produtos em cards (Guia UX CustoCerto). */
export const PASSO_LISTA_PRODUTOS = 3;

/** Incremento para listagem principal de produtos (tela Produtos). */
export const PASSO_LISTA_CATALOGO_PRODUTOS = 6;

/** Incremento para listas de ingredientes/embalagens. */
export const PASSO_LISTA_INGREDIENTES = 6;

/** @deprecated Use PASSO_LISTA_PRODUTOS */
export const PASSO_LISTA = PASSO_LISTA_PRODUTOS;

export type ListaProgressiva<T> = {
  itens: T[];
  total: number;
  mostrando: number;
  restante: number;
  precisaControle: boolean;
  tudoVisivel: boolean;
};

/**
 * Limita a exibição progressiva de itens (3 por vez para produtos).
 * Com busca ativa, retorna todos os itens sem controle de expansão.
 */
export function limitarListaProgressiva<T>(
  lista: T[],
  buscaAtiva: boolean,
  quantidadeVisivel: number,
  passo: number = PASSO_LISTA_PRODUTOS,
): ListaProgressiva<T> {
  const total = lista.length;

  if (buscaAtiva) {
    return {
      itens: lista,
      total,
      mostrando: total,
      restante: 0,
      precisaControle: false,
      tudoVisivel: true,
    };
  }

  if (total <= passo) {
    return {
      itens: lista,
      total,
      mostrando: total,
      restante: 0,
      precisaControle: false,
      tudoVisivel: true,
    };
  }

  const mostrando = Math.min(Math.max(quantidadeVisivel, passo), total);

  return {
    itens: lista.slice(0, mostrando),
    total,
    mostrando,
    restante: total - mostrando,
    precisaControle: true,
    tudoVisivel: mostrando >= total,
  };
}

export function quantidadeProximoPasso(
  restante: number,
  passo: number = PASSO_LISTA_PRODUTOS,
): number {
  return Math.min(restante, passo);
}

export function textoMostrarMais(
  restante: number,
  passo: number = PASSO_LISTA_PRODUTOS,
): string {
  return `Mostrar mais ${quantidadeProximoPasso(restante, passo)}`;
}

export function textoMostrarMaisInsumos(
  restante: number,
  tipo: 'ingredientes' | 'embalagens',
  passo: number = PASSO_LISTA_INGREDIENTES,
): string {
  const quantidade = quantidadeProximoPasso(restante, passo);
  return `▼ Mostrar mais ${quantidade} ${tipo}`;
}

/** Indicador discreto acima do botão "Mostrar mais". Ex.: Mostrando 6 de 24 ingredientes */
export function textoMostrandoInsumos(
  mostrando: number,
  total: number,
  tipo: 'ingredientes' | 'embalagens',
): string {
  return `Mostrando ${mostrando} de ${total} ${tipo}`;
}

export const TEXTO_RECOLHER_LISTA = 'Recolher lista';

export const TEXTO_MOSTRAR_MENOS_INSUMOS = '▲ Mostrar menos';

export const TEXTO_MOSTRAR_MENOS_PRODUTOS = '▲ Mostrar menos';

export function textoMostrarMaisProdutos(
  restante: number,
  passo: number = PASSO_LISTA_CATALOGO_PRODUTOS,
): string {
  const quantidade = quantidadeProximoPasso(restante, passo);
  return `▼ Mostrar mais ${quantidade} produtos`;
}

/**
 * Calcula quantos itens devem ficar visíveis para revelar o índice mais distante,
 * respeitando quantidade inicial e incremento de expansão (ex.: 6 em 6).
 */
export function calcularQuantidadeVisivelParaRevelar(
  totalItens: number,
  indiceMaisDistante: number,
  quantidadeInicial: number,
  incremento: number,
): number {
  if (indiceMaisDistante < 0) return quantidadeInicial;
  const necessario = indiceMaisDistante + 1;
  if (necessario <= quantidadeInicial) return quantidadeInicial;
  if (totalItens <= quantidadeInicial) return totalItens;
  const extra = necessario - quantidadeInicial;
  const passos = Math.ceil(extra / incremento);
  return Math.min(quantidadeInicial + passos * incremento, totalItens);
}
