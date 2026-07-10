/** Incremento padrão para listas de produtos em cards (Guia UX CustoCerto). */
export const PASSO_LISTA_PRODUTOS = 3;

/** Incremento para listas de ingredientes/embalagens (fora do escopo de produtos). */
export const PASSO_LISTA_INGREDIENTES = 9;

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

export const TEXTO_RECOLHER_LISTA = 'Recolher lista';
