import { normalizarCabecalho } from '@/lib/importacao/texto';
import type { DefinicaoTipoImportacao, MapeamentoColunas } from '@/lib/importacao/tiposImportacao';

export type SugestaoMapeamento = {
  mapeamento: MapeamentoColunas;
  /** Campos em que a IA não tinha certeza (confiança baixa). */
  camposComDuvida: string[];
  mensagemAssistente: string;
};

/** Colunas calculadas — não mapear como preço de compra. */
function cabecalhoParecePrecoCalculado(cabecalho: string): boolean {
  const n = normalizarCabecalho(cabecalho);
  if (!n) return false;
  return (
    n.includes('custo por') ||
    n.includes('custo unitario') ||
    n.includes('custo total') ||
    n.includes('preco unitario') ||
    n.includes('preço unitario') ||
    (n.includes('unitario') && (n.includes('custo') || n.includes('preco')))
  );
}

/**
 * Família financeira — nunca mapear como quantidade (mesmo em empate/baixa confiança).
 * Ex.: Custo Total, Valor Total, Subtotal, Preço Total.
 */
export function cabecalhoPareceCampoFinanceiro(cabecalho: string): boolean {
  const n = normalizarCabecalho(cabecalho);
  if (!n) return false;
  if (
    n.includes('custo total') ||
    n.includes('valor total') ||
    n.includes('preco total') ||
    n.includes('preço total') ||
    n.includes('custo da receita') ||
    n.includes('custo receita') ||
    n.includes('subtotal') ||
    n === 'total' ||
    n.startsWith('total ')
  ) {
    return true;
  }
  if (
    (n.includes('custo') || n.includes('valor') || n.includes('preco') || n.includes('preço')) &&
    (n.includes('total') || n.includes('unitario') || n.includes('unitário') || n.includes('r$'))
  ) {
    return true;
  }
  if (n.includes('r$') || n.startsWith('rs ')) return true;
  return cabecalhoParecePrecoCalculado(cabecalho);
}

/**
 * Cabeçalhos de quantidade de COMPRA — não devem mapear como quantidade da receita.
 */
function cabecalhoPareceQuantidadeCompra(cabecalho: string): boolean {
  const n = normalizarCabecalho(cabecalho);
  if (!n) return false;
  return (
    n.includes('embalag') ||
    n.includes('comprad') ||
    n.includes('compra') ||
    n.includes('pacote') ||
    n.includes('por pacote')
  );
}

/**
 * Preferência ao desempatar quantidade da receita:
 * "Quantidade Utilizada" > "Quantidade" genérica; nunca cabeçalhos de compra.
 */
function preferenciaQuantidadeReceita(cabecalho: string): number {
  const n = normalizarCabecalho(cabecalho);
  if (!n || cabecalhoPareceQuantidadeCompra(cabecalho)) return -1000;
  if (cabecalhoPareceCampoFinanceiro(cabecalho)) return -1000;
  let p = 0;
  if (
    n.includes('utilizada') ||
    n.includes('usada') ||
    n.includes('na receita') ||
    n.includes('da receita')
  ) {
    p += 80;
  }
  // Cabeçalhos mais específicos (mais tokens) vencem empates 100×100.
  p += Math.min(n.split(' ').filter(Boolean).length * 10, 40);
  p += Math.min(n.length, 30);
  return p;
}

/**
 * Em empate de candidatos, escolhe o melhor cabeçalho elegível (não usado).
 * Para quantidade da receita, aplica preferência semântica.
 */
function escolherVencedorEmpate(
  campoId: string,
  lista: Array<{ cabecalho: string; score: number }>,
  usados: Set<string>,
): { cabecalho: string; score: number } | null {
  const elegiveis = lista.filter((c) => c.score >= 60 && !usados.has(c.cabecalho));
  if (elegiveis.length === 0) return null;

  if (campoId === 'quantidade') {
    const ranqueados = [...elegiveis].sort((a, b) => {
      const pa = preferenciaQuantidadeReceita(a.cabecalho);
      const pb = preferenciaQuantidadeReceita(b.cabecalho);
      if (pb !== pa) return pb - pa;
      return b.score - a.score;
    });
    const melhor = ranqueados[0];
    if (!melhor || preferenciaQuantidadeReceita(melhor.cabecalho) < 0) return null;
    return melhor;
  }

  // Demais campos: empate próximo continua em dúvida (comportamento anterior).
  return null;
}

/**
 * Sugere mapeamento coluna → campo do CustoCerto com base em sinônimos.
 * Nunca força mapeamento com confiança baixa — deixa null e marca dúvida.
 */
export function sugerirMapeamentoColunas(
  cabecalhos: string[],
  definicao: DefinicaoTipoImportacao,
): SugestaoMapeamento {
  const mapeamento: MapeamentoColunas = {};
  const camposComDuvida: string[] = [];
  const usados = new Set<string>();
  const ehFichaTecnica =
    definicao.id === 'fichas' ||
    definicao.id === 'fichas-lote' ||
    definicao.id.includes('ficha');

  for (const cab of cabecalhos) {
    mapeamento[cab] = null;
  }

  const candidatosPorCampo = new Map<string, Array<{ cabecalho: string; score: number }>>();

  for (const campo of definicao.campos) {
    const sinonimos = definicao.sinonimosPorCampo[campo.id] ?? [campo.rotulo];
    const sinonimosNorm = sinonimos.map(normalizarCabecalho);

    for (const cab of cabecalhos) {
      if (campo.id === 'preco' && cabecalhoParecePrecoCalculado(cab)) {
        continue;
      }
      // Financeiro nunca disputa quantidade (Custo Total, Valor Total, etc.).
      if (campo.id === 'quantidade' && cabecalhoPareceCampoFinanceiro(cab)) {
        continue;
      }
      // Só em ficha: não confundir quantidade da receita com quantidade de compra/embalagem.
      if (
        ehFichaTecnica &&
        campo.id === 'quantidade' &&
        cabecalhoPareceQuantidadeCompra(cab)
      ) {
        continue;
      }
      const cabNorm = normalizarCabecalho(cab);
      if (
        campo.id === 'unidade' &&
        (cabNorm.includes('unidade de uso') || cabNorm.includes('unidade uso'))
      ) {
        continue;
      }

      let score = 0;

      for (const sin of sinonimosNorm) {
        if (!sin) continue;
        if (cabNorm === sin) {
          score = Math.max(score, 100);
        } else if (cabNorm.includes(sin) || sin.includes(cabNorm)) {
          score = Math.max(score, 70);
        } else {
          const tokensCab = new Set(cabNorm.split(' ').filter(Boolean));
          const tokensSin = sin.split(' ').filter(Boolean);
          const comuns = tokensSin.filter((t) => tokensCab.has(t)).length;
          if (comuns > 0) {
            score = Math.max(score, 40 + comuns * 10);
          }
        }
      }

      if (score > 0) {
        const lista = candidatosPorCampo.get(campo.id) ?? [];
        lista.push({ cabecalho: cab, score });
        candidatosPorCampo.set(campo.id, lista);
      }
    }
  }

  const ordenados = definicao.campos
    .map((campo) => {
      const lista = (candidatosPorCampo.get(campo.id) ?? []).sort((a, b) => b.score - a.score);
      return { campo, melhor: lista[0] as { cabecalho: string; score: number } | undefined, lista };
    })
    .sort((a, b) => (b.melhor?.score ?? 0) - (a.melhor?.score ?? 0));

  for (const { campo, melhor, lista } of ordenados) {
    if (!melhor) {
      if (campo.obrigatorio) camposComDuvida.push(campo.id);
      continue;
    }

    const segundo = lista[1];
    const empateProximo = segundo && melhor.score - segundo.score < 15 && segundo.score >= 60;
    const confiancaBaixa = melhor.score < 60;

    if (usados.has(melhor.cabecalho) || confiancaBaixa) {
      camposComDuvida.push(campo.id);
      continue;
    }

    if (empateProximo) {
      const vencedor = ehFichaTecnica
        ? escolherVencedorEmpate(campo.id, lista, usados)
        : null;
      if (!vencedor) {
        camposComDuvida.push(campo.id);
        continue;
      }
      mapeamento[vencedor.cabecalho] = campo.id;
      usados.add(vencedor.cabecalho);
      if (vencedor.score < 85) {
        camposComDuvida.push(campo.id);
      }
      continue;
    }

    mapeamento[melhor.cabecalho] = campo.id;
    usados.add(melhor.cabecalho);

    if (melhor.score < 85) {
      camposComDuvida.push(campo.id);
    }
  }

  const mapeados = Object.values(mapeamento).filter(Boolean).length;
  const mensagemAssistente =
    mapeados > 0
      ? camposComDuvida.length > 0
        ? 'Identificamos automaticamente a maioria dos campos. Confira os que ficaram em dúvida.'
        : 'Identificamos automaticamente os campos da sua planilha.'
      : 'Não conseguimos identificar os campos automaticamente. Selecione o mapeamento manualmente.';

  return { mapeamento, camposComDuvida, mensagemAssistente };
}

export function campoDestinoDaColuna(
  mapeamento: MapeamentoColunas,
  coluna: string,
): string | null {
  return mapeamento[coluna] ?? null;
}

/** Inverte mapeamento: campoId → nome da coluna (primeira ocorrência). */
export function colunaPorCampo(mapeamento: MapeamentoColunas): Record<string, string | null> {
  const inverso: Record<string, string | null> = {};
  for (const [coluna, campoId] of Object.entries(mapeamento)) {
    if (!campoId) continue;
    if (!inverso[campoId]) inverso[campoId] = coluna;
  }
  return inverso;
}
