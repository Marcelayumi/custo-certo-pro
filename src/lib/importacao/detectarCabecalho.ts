import { normalizarCabecalho } from '@/lib/importacao/texto';
import {
  SINONIMOS_COLUNA_INGREDIENTE,
  SINONIMOS_COLUNA_PRODUTO,
  SINONIMOS_COLUNA_QUANTIDADE,
  SINONIMOS_COLUNA_UNIDADE,
  SINONIMOS_SINAL_CABECALHO_CUSTO_PRECO,
  SINONIMOS_SINAL_CABECALHO_NOME_GENERICO,
} from '@/lib/importacao/sinonimosColunasImportacao';

/** Quantas linhas iniciais vasculhamos em busca do cabeçalho verdadeiro. */
export const LINHAS_BUSCA_CABECALHO = 20;

/**
 * Tokens conhecidos de cabeçalhos de fichas / insumos / produtos.
 * Pesos maiores = mais decisivos. Sinônimos vêm da fonte única compartilhada.
 */
const SINAIS_CABECALHO: Array<{ sinonimos: string[]; peso: number }> = [
  {
    peso: 4,
    // Mesma base da heurística de ficha (sem rótulos só de seção "embalagem")
    sinonimos: [...SINONIMOS_COLUNA_INGREDIENTE].filter(
      (s) => !s.includes('embalag') && s !== 'embalagem',
    ),
  },
  {
    peso: 4,
    sinonimos: [...SINONIMOS_COLUNA_QUANTIDADE],
  },
  {
    peso: 3,
    sinonimos: [...SINONIMOS_COLUNA_UNIDADE],
  },
  {
    peso: 3,
    sinonimos: [...SINONIMOS_COLUNA_PRODUTO],
  },
  {
    peso: 2,
    sinonimos: [...SINONIMOS_SINAL_CABECALHO_NOME_GENERICO],
  },
  {
    peso: 1,
    sinonimos: [...SINONIMOS_SINAL_CABECALHO_CUSTO_PRECO],
  },
];

function celulaCombinaSinonimo(celulaNorm: string, sinonimoNorm: string): boolean {
  if (!celulaNorm || !sinonimoNorm) return false;
  if (celulaNorm === sinonimoNorm) return true;
  // Evita match curto demais (ex.: "un" dentro de "custo unitario")
  if (sinonimoNorm.length <= 2) return false;
  return celulaNorm.includes(sinonimoNorm) || sinonimoNorm.includes(celulaNorm);
}

/**
 * Pontua uma linha como candidata a cabeçalho.
 * Retorna 0 se não parecer cabeçalho de tabela.
 */
export function pontuarLinhaComoCabecalho(celulas: string[]): number {
  const celulasNorm = celulas
    .map((c) => normalizarCabecalho(String(c ?? '').trim()))
    .filter(Boolean);

  if (celulasNorm.length === 0) return 0;

  // Título longo de uma célula só raramente é cabeçalho
  if (celulasNorm.length === 1 && celulasNorm[0]!.length > 40) return 0;

  let score = 0;
  let sinaisFortes = 0;
  const usados = new Set<number>();

  for (const sinal of SINAIS_CABECALHO) {
    for (let i = 0; i < celulasNorm.length; i += 1) {
      if (usados.has(i)) continue;
      const cel = celulasNorm[i]!;
      const bate = sinal.sinonimos.some((s) =>
        celulaCombinaSinonimo(cel, normalizarCabecalho(s)),
      );
      if (bate) {
        score += sinal.peso;
        if (sinal.peso >= 3) sinaisFortes += 1;
        usados.add(i);
        break;
      }
    }
  }

  // Exige pelo menos 2 sinais fortes (ex.: ingrediente + quantidade)
  // ou score alto com 2+ colunas reconhecidas
  if (sinaisFortes >= 2) return score;
  if (usados.size >= 2 && score >= 5) return score;
  return 0;
}

export type ResultadoDeteccaoCabecalho = {
  /** Índice 0-based da linha de cabeçalho na matriz. */
  indiceCabecalho: number;
  score: number;
};

/**
 * Localiza a linha de cabeçalho verdadeiro nas primeiras N linhas.
 * Se nada for encontrado com confiança, usa a primeira linha com células (compatível
 * com planilhas simples já homologadas).
 */
export function detectarIndiceCabecalho(
  matriz: unknown[][],
  maxLinhas: number = LINHAS_BUSCA_CABECALHO,
): ResultadoDeteccaoCabecalho {
  const limite = Math.min(matriz.length, maxLinhas);
  let melhor: ResultadoDeteccaoCabecalho = { indiceCabecalho: 0, score: 0 };

  for (let i = 0; i < limite; i += 1) {
    const row = (matriz[i] ?? []) as unknown[];
    const celulas = row.map((c) => String(c ?? '').trim());
    const score = pontuarLinhaComoCabecalho(celulas);
    if (score > melhor.score) {
      melhor = { indiceCabecalho: i, score };
    }
  }

  if (melhor.score > 0) return melhor;

  // Fallback: primeira linha com qualquer conteúdo (modelos simples)
  for (let i = 0; i < matriz.length; i += 1) {
    const row = (matriz[i] ?? []) as unknown[];
    if (row.some((c) => String(c ?? '').trim())) {
      return { indiceCabecalho: i, score: 0 };
    }
  }

  return { indiceCabecalho: 0, score: 0 };
}

export function linhaMatrizVazia(row: unknown[] | undefined): boolean {
  if (!row || row.length === 0) return true;
  return row.every((c) => !String(c ?? '').trim());
}

/** Reexport para consumidores que pontuam linha com a mesma lista de ingredientes. */
export { SINONIMOS_COLUNA_INGREDIENTE };
