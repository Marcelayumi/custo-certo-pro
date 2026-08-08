/**
 * Detecção conservadora de múltiplas tabelas na mesma aba.
 * Não altera planilhaDeAba (homologado) — é um caminho paralelo.
 */

import {
  linhaMatrizVazia,
  pontuarLinhaComoCabecalho,
} from '@/lib/importacao/detectarCabecalho';
import { normalizarCabecalho } from '@/lib/importacao/texto';

export type RegiaoTabelaDetectada = {
  /** Índice 0-based da linha de cabeçalho. */
  indiceCabecalho: number;
  /** Índice exclusivo do fim dos dados (primeira linha após a última de dados). */
  indiceFimExclusivo: number;
  cabecalhos: string[];
  /** Linhas de dados como mapas cabeçalho → valor. */
  linhas: Record<string, string>[];
  scoreCabecalho: number;
};

function celulaParaTexto(valor: unknown): string {
  if (valor == null) return '';
  if (typeof valor === 'number' && Number.isFinite(valor)) return String(valor);
  return String(valor).trim();
}

function extrairCabecalhosUnicos(row: unknown[]): {
  cabecalhos: string[];
  indicesUteis: number[];
} {
  const bruto = row.map(celulaParaTexto);
  const cabecalhos: string[] = [];
  const indicesUteis: number[] = [];
  bruto.forEach((nome, idx) => {
    if (!nome) return;
    let unico = nome;
    let n = 2;
    while (cabecalhos.includes(unico)) {
      unico = `${nome} (${n})`;
      n += 1;
    }
    cabecalhos.push(unico);
    indicesUteis.push(idx);
  });
  return { cabecalhos, indicesUteis };
}

function linhaPareceTituloSecao(row: unknown[]): boolean {
  const celulas = row.map(celulaParaTexto).filter(Boolean);
  if (celulas.length === 0) return false;
  if (celulas.length > 2) return false;
  const texto = celulas.join(' ');
  const norm = normalizarCabecalho(texto);
  if (!norm || norm.length < 4) return false;
  // Título típico: poucas colunas preenchidas e score de cabeçalho baixo
  if (pontuarLinhaComoCabecalho(celulas) >= 5) return false;
  return (
    norm.includes('embalag') ||
    norm.includes('ingred') ||
    norm.includes('insumo') ||
    norm.includes('materia') ||
    norm.includes('item') ||
    norm.includes('base')
  );
}

/**
 * Varre a matriz inteira em busca de várias regiões cabeçalho+dados.
 * Só retorna 2+ regiões quando a separação é clara (linha vazia ou título).
 * Caso contrário, retorna [] para o chamador usar o caminho homologado (1 tabela).
 */
export function detectarRegioesTabelaNaMatriz(matriz: unknown[][]): RegiaoTabelaDetectada[] {
  if (!matriz.length) return [];

  const candidatos: Array<{ indice: number; score: number }> = [];
  for (let i = 0; i < matriz.length; i += 1) {
    const row = (matriz[i] ?? []) as unknown[];
    const celulas = row.map((c) => String(c ?? '').trim());
    const score = pontuarLinhaComoCabecalho(celulas);
    if (score >= 5) {
      candidatos.push({ indice: i, score });
    }
  }

  if (candidatos.length < 2) return [];

  // Exige separação: entre dois cabeçalhos deve haver linha vazia ou título de seção
  const regioesValidas: Array<{ indice: number; score: number }> = [];
  for (let c = 0; c < candidatos.length; c += 1) {
    const atual = candidatos[c]!;
    if (regioesValidas.length === 0) {
      regioesValidas.push(atual);
      continue;
    }
    const anterior = regioesValidas[regioesValidas.length - 1]!;
    let separado = false;
    for (let r = anterior.indice + 1; r < atual.indice; r += 1) {
      const row = (matriz[r] ?? []) as unknown[];
      if (linhaMatrizVazia(row) || linhaPareceTituloSecao(row)) {
        separado = true;
        break;
      }
    }
    if (separado) regioesValidas.push(atual);
  }

  if (regioesValidas.length < 2) return [];

  const regioes: RegiaoTabelaDetectada[] = [];

  for (let i = 0; i < regioesValidas.length; i += 1) {
    const { indice: indiceCabecalho, score } = regioesValidas[i]!;
    const limite =
      i + 1 < regioesValidas.length ? regioesValidas[i + 1]!.indice : matriz.length;
    const rowCab = (matriz[indiceCabecalho] ?? []) as unknown[];
    const { cabecalhos, indicesUteis } = extrairCabecalhosUnicos(rowCab);
    if (cabecalhos.length < 2) continue;

    const linhas: Record<string, string>[] = [];
    let vaziasSeguidas = 0;
    for (let r = indiceCabecalho + 1; r < limite; r += 1) {
      const row = (matriz[r] ?? []) as unknown[];
      if (linhaMatrizVazia(row)) {
        vaziasSeguidas += 1;
        if (vaziasSeguidas >= 1 && linhas.length > 0) break;
        continue;
      }
      if (linhaPareceTituloSecao(row) && linhas.length > 0) break;
      vaziasSeguidas = 0;

      const mapa: Record<string, string> = {};
      indicesUteis.forEach((colIdx, j) => {
        mapa[cabecalhos[j]!] = celulaParaTexto(row[colIdx]);
      });
      if (Object.values(mapa).some((v) => v)) linhas.push(mapa);
    }

    // Conservador: precisa de pelo menos 2 linhas de dados
    if (linhas.length < 2) continue;

    regioes.push({
      indiceCabecalho,
      indiceFimExclusivo: indiceCabecalho + 1 + linhas.length,
      cabecalhos,
      linhas,
      scoreCabecalho: score,
    });
  }

  return regioes.length >= 2 ? regioes : [];
}
