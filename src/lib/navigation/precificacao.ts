export const PRECIFICACAO_PRODUTO_QUERY = 'produto';

export function rotaPrecificacaoProduto(produtoId: string): string {
  const params = new URLSearchParams({ [PRECIFICACAO_PRODUTO_QUERY]: produtoId });
  return `/precificacao?${params.toString()}`;
}
