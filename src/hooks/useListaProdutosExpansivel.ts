import { useEffect, useMemo, useState } from 'react';
import {
  limitarListaProgressiva,
  PASSO_LISTA_PRODUTOS,
  type ListaProgressiva,
} from '@/lib/ui/listaProgressiva';

type OpcoesListaExpansivel = {
  quantidadeInicial?: number;
  incremento?: number;
};

export function useListaProdutosExpansivel<T>(
  lista: T[],
  buscaAtiva: boolean,
  opcoes: OpcoesListaExpansivel = {},
): {
  listaProgressiva: ListaProgressiva<T>;
  expandir: () => void;
  recolher: () => void;
} {
  const incremento = opcoes.incremento ?? PASSO_LISTA_PRODUTOS;
  const quantidadeInicial = opcoes.quantidadeInicial ?? incremento;

  const [quantidadeVisivel, setQuantidadeVisivel] = useState(quantidadeInicial);

  useEffect(() => {
    setQuantidadeVisivel(quantidadeInicial);
  }, [buscaAtiva, quantidadeInicial, lista.length]);

  const listaProgressiva = useMemo(
    () => limitarListaProgressiva(lista, buscaAtiva, quantidadeVisivel, incremento),
    [lista, buscaAtiva, quantidadeVisivel, incremento],
  );

  const expandir = () => {
    setQuantidadeVisivel((prev) => Math.min(prev + incremento, lista.length));
  };

  const recolher = () => {
    setQuantidadeVisivel(quantidadeInicial);
  };

  return { listaProgressiva, expandir, recolher };
}
