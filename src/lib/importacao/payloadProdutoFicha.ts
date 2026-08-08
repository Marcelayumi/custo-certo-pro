import type { ProdutoInput } from '@/hooks/useProducts';
import type { TipoProduto } from '@/types';

/**
 * Produto criado na importação de fichas:
 * - Base para Produção → preparo
 * - rendimento > 1 → tipo receita (produção em lote)
 * - rendimento = 1 ou ausente → unitario (API força rendimento 1)
 * - categoria null → "Outros" na tela de Produtos
 *
 * Não altera fórmulas de precificação — só alimenta o cadastro.
 */
export function payloadProdutoImportacaoFicha(
  nome: string,
  opts?: {
    rendimento?: number | null;
    tempo_producao?: number | null;
    /** Quando Base para Produção. */
    tipo?: TipoProduto;
  },
): ProdutoInput {
  const rendimento =
    opts?.rendimento != null && opts.rendimento > 0 ? opts.rendimento : undefined;
  const tempo =
    opts?.tempo_producao != null && opts.tempo_producao > 0
      ? Math.floor(opts.tempo_producao)
      : undefined;

  const tipoExplicito = opts?.tipo;
  const tipo: TipoProduto =
    tipoExplicito === 'preparo'
      ? 'preparo'
      : rendimento != null && rendimento > 1
        ? 'receita'
        : 'unitario';

  return {
    nome,
    tipo,
    preco_venda: 0,
    categoria: null,
    ...(rendimento != null && (rendimento > 1 || tipo === 'preparo')
      ? { rendimento }
      : {}),
    ...(tempo != null ? { tempo_producao: tempo } : {}),
    skipDefaultToast: true,
  };
}
