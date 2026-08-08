import { useEffect, useMemo, useState } from 'react';
import {
  calcularQuantidadeVisivelParaRevelar,
  limitarListaProgressiva,
  PASSO_LISTA_PRODUTOS,
  type ListaProgressiva,
} from '@/lib/ui/listaProgressiva';

type OpcoesListaExpansivel<T> = {
  quantidadeInicial?: number;
  incremento?: number;
  revelarItemIds?: string[];
  getItemKey?: (item: T) => string;
};

export function useListaProdutosExpansivel<T>(
  lista: T[],
  buscaAtiva: boolean,
  opcoes: OpcoesListaExpansivel<T> = {},
): {
  listaProgressiva: ListaProgressiva<T>;
  expandir: () => void;
  recolher: () => void;
} {
  const incremento = opcoes.incremento ?? PASSO_LISTA_PRODUTOS;
  const quantidadeInicial = opcoes.quantidadeInicial ?? incremento;
  const revelarItemIds = opcoes.revelarItemIds;
  const getItemKey = opcoes.getItemKey;

  const sinalRevelacao = useMemo(() => {
    if (!revelarItemIds?.length) return '';
    return revelarItemIds.slice().sort().join('|');
  }, [revelarItemIds]);

  const [quantidadeVisivel, setQuantidadeVisivel] = useState(quantidadeInicial);
  const [revelacaoConsumida, setRevelacaoConsumida] = useState<string | null>(null);

  useEffect(() => {
    setQuantidadeVisivel(quantidadeInicial);
    setRevelacaoConsumida(null);
  }, [buscaAtiva, quantidadeInicial, lista.length]);

  useEffect(() => {
    if (!revelarItemIds?.length || !getItemKey) return;
    if (revelacaoConsumida === sinalRevelacao) return;

    const ids = new Set(revelarItemIds);
    let indiceMaisDistante = -1;
    lista.forEach((item, indice) => {
      if (ids.has(getItemKey(item))) indiceMaisDistante = indice;
    });

    if (indiceMaisDistante < 0) return;

    const alvo = calcularQuantidadeVisivelParaRevelar(
      lista.length,
      indiceMaisDistante,
      quantidadeInicial,
      incremento,
    );
    setQuantidadeVisivel(alvo);
  }, [
    revelarItemIds,
    lista,
    quantidadeInicial,
    incremento,
    getItemKey,
    sinalRevelacao,
    revelacaoConsumida,
  ]);

  useEffect(() => {
    if (revelarItemIds?.length) return;
    setRevelacaoConsumida(null);
    setQuantidadeVisivel(quantidadeInicial);
  }, [revelarItemIds, quantidadeInicial]);

  const listaProgressiva = useMemo(
    () => limitarListaProgressiva(lista, buscaAtiva, quantidadeVisivel, incremento),
    [lista, buscaAtiva, quantidadeVisivel, incremento],
  );

  const expandir = () => {
    setQuantidadeVisivel((prev) => Math.min(prev + incremento, lista.length));
  };

  const recolher = () => {
    setQuantidadeVisivel(quantidadeInicial);
    if (sinalRevelacao) {
      setRevelacaoConsumida(sinalRevelacao);
    }
  };

  return { listaProgressiva, expandir, recolher };
}
