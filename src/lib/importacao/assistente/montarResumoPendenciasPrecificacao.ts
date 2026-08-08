import type { ProdutoListItem } from '@/lib/api/productMappers';
import type { ResumoPendenciasPrecificacaoDados } from '@/components/importacao/assistente/ResumoPendenciasPrecificacao';

/**
 * Monta o resumo de pendências de precificação a partir de dados já disponíveis.
 * Não altera regras de importação — apenas interpreta o catálogo atual.
 */
export function montarResumoPendenciasPrecificacao(input: {
  produtos: ProdutoListItem[];
  /** Contagem opcional já existente no resumo da importação. */
  produtosCriadosNaSessao?: number;
  insumosSemCusto?: number;
}): ResumoPendenciasPrecificacaoDados {
  const vendaveis = input.produtos.filter((p) => p.tipo !== 'revenda' && p.tipo !== 'preparo');
  const precisamTempo = vendaveis.filter((p) => (p.tempo_producao ?? 0) <= 0).length;
  const semPreco = vendaveis.filter((p) => (p.preco_venda ?? 0) <= 0).length;
  const prontos = Math.max(0, vendaveis.length - precisamTempo - semPreco);

  return {
    produtosImportados:
      input.produtosCriadosNaSessao && input.produtosCriadosNaSessao > 0
        ? input.produtosCriadosNaSessao
        : vendaveis.length,
    prontosParaPrecificar: prontos,
    precisamCompra: input.insumosSemCusto ?? 0,
    precisamTempo,
    possuemIngredientesPendentes: 0,
  };
}
