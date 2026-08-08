import { useMemo } from 'react';
import { useQueries } from '@tanstack/react-query';
import { useTenantId } from '@/lib/auth/tenantScope';
import { produtoPrecosCanalPorProdutoQueryKey } from '@/lib/canais/queryKeys';
import {
  produtoTemCanalConfigurado,
  type ProdutoPainelPrecificacao,
} from '@/lib/precificacao/painelPrecificacao';
import { fetchProdutoPrecosCanal } from '@/services/api/produtoPrecoCanalService';

export function useProdutosCanalConfigurado(produtos: ProdutoPainelPrecificacao[]) {
  const tenantId = useTenantId();

  const elegiveis = useMemo(
    () =>
      produtos.filter(
        (produto) => produto.tipo !== 'preparo' && Number(produto.preco_venda) > 0,
      ),
    [produtos],
  );

  const consultas = useQueries({
    queries: elegiveis.map((produto) => ({
      queryKey: [
        ...produtoPrecosCanalPorProdutoQueryKey(tenantId ?? '__no-tenant__', produto.id),
        'resumo-card',
      ],
      queryFn: ({ signal }: { signal?: AbortSignal }) =>
        fetchProdutoPrecosCanal(produto.id, Number(produto.preco_venda), signal),
      enabled: !!tenantId,
      staleTime: 60_000,
    })),
  });

  return useMemo(() => {
    const mapa = new Map<string, boolean>();
    elegiveis.forEach((produto, indice) => {
      const dados = consultas[indice]?.data;
      mapa.set(
        produto.id,
        dados ? produtoTemCanalConfigurado(dados.itens) : false,
      );
    });
    return mapa;
  }, [consultas, elegiveis]);
}
