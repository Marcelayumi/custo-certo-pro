import { normalizarTexto } from '@/lib/importacao/texto';

/**
 * Identifica linhas de agregação/resumo que nunca devem virar
 * ingrediente, embalagem, produto ou Base para Produção.
 *
 * Normaliza maiúsculas, acentos, espaços e pequenas variações textuais.
 */
export function linhaPareceAgregacaoResumo(texto: string | null | undefined): boolean {
  const n = normalizarTexto(String(texto ?? ''));
  if (!n) return false;

  // Totais e resumos
  if (
    n === 'total' ||
    n === 'custo total' ||
    n === 'total geral' ||
    n === 'resumo' ||
    n.startsWith('resumo ') ||
    n.startsWith('total ') ||
    n.includes('custo total') ||
    n.includes('preco de venda')
  ) {
    return true;
  }

  // Subtotais (qualquer variação: Subtotal Embalagem, Subtotal Ingredientes (CMV), …)
  if (n === 'subtotal' || n.startsWith('subtotal ') || n.includes(' subtotal')) {
    return true;
  }

  return false;
}
