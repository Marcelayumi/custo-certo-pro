/**
 * Separa células no formato "100g", "0,5kg", "250 gr", "3 litros", "10m", "rolo 10m".
 */

import { parseNumeroBr } from '@/lib/importacao/texto';
import { parseNumeroPorExtenso } from '@/lib/importacao/correcoesInteligentes/numeroPorExtenso';
import { parseUnidadeImportacao } from '@/lib/importacao/tipos/insumos';
import type { UnidadeCompra } from '@/lib/insumos/compraInsumo';

export type QuantidadeUnidadeSeparadas = {
  quantidade: number;
  unidade: UnidadeCompra;
  /** Texto da quantidade reconhecida (ex.: "100", "0,5"). */
  quantidadeTexto: string;
  /** Texto da unidade reconhecida (ex.: "g", "gr"). */
  unidadeTexto: string;
};

const PADRAO_NUMERO_UNIDADE =
  /^(\d+(?:[.,]\d+)?)\s*([a-zA-Zà-úÀ-Ú]+)$/u;

const PADRAO_EXTENSO_UNIDADE =
  /^([a-zà-ú\s]+?)\s+([a-zA-Zà-úÀ-Ú]+)$/u;

/** Ex.: "rolo 10m", "rolo c/ 10 m", "rolo com 10 metros", "10m", "10 m". */
const PADRAO_COMPRIMENTO_EMBALAGEM =
  /(?:rolo\s*(?:c\/|com)?\s*)?(\d+(?:[.,]\d+)?)\s*(mm|cm|m|metros?|centimetros?|milimetros?)\b/iu;

function tentarSeparar(
  qtdTexto: string,
  unidadeTexto: string,
): QuantidadeUnidadeSeparadas | null {
  const unidade = parseUnidadeImportacao(unidadeTexto);
  if (!unidade) return null;

  let quantidade = parseNumeroBr(qtdTexto);
  if (quantidade == null) {
    quantidade = parseNumeroPorExtenso(qtdTexto);
  }
  if (quantidade == null || quantidade <= 0) return null;

  return {
    quantidade,
    unidade,
    quantidadeTexto: qtdTexto.trim(),
    unidadeTexto: unidadeTexto.trim(),
  };
}

/** Extrai comprimento embutido em descrições de embalagem (rolo, etc.). */
export function extrairComprimentoEmbalagem(
  valor: string,
): QuantidadeUnidadeSeparadas | null {
  if (valor == null) return null;
  const texto = String(valor).trim();
  if (!texto) return null;

  const m = texto.match(PADRAO_COMPRIMENTO_EMBALAGEM);
  if (!m) return null;
  return tentarSeparar(m[1], m[2]);
}

/**
 * Se a célula já é só número ou só unidade, retorna null (não é o caso "juntas").
 */
export function separarQuantidadeUnidade(valor: string): QuantidadeUnidadeSeparadas | null {
  if (valor == null) return null;
  const texto = String(valor).trim();
  if (!texto) return null;

  // Já é unidade pura → não é combinação
  if (parseUnidadeImportacao(texto)) return null;
  // Já é número puro → não é combinação
  if (parseNumeroBr(texto) != null && !/[a-zA-Zà-úÀ-Ú]/.test(texto)) return null;

  const mNum = texto.match(PADRAO_NUMERO_UNIDADE);
  if (mNum) {
    return tentarSeparar(mNum[1], mNum[2]);
  }

  // "250 gr" / "3 litros" (já coberto pelo regex com espaço)
  // "meio kg" / "quatrocentos g"
  const mExt = texto.match(PADRAO_EXTENSO_UNIDADE);
  if (mExt) {
    const parteEsq = mExt[1].trim();
    const parteDir = mExt[2].trim();
    // Preferir unidade à direita
    const viaDir = tentarSeparar(parteEsq, parteDir);
    if (viaDir) return viaDir;
  }

  // Colado sem espaço: "100g", "0,5kg", "10m" — o regex já cobre; reforço para letras coladas
  const mColado = texto.match(/^(\d+(?:[.,]\d+)?)([a-zA-Zà-úÀ-Ú]+)$/u);
  if (mColado) {
    return tentarSeparar(mColado[1], mColado[2]);
  }

  // Embalagem com comprimento: "rolo 10m", "rolo c/ 10 m"
  const comprimento = extrairComprimentoEmbalagem(texto);
  if (comprimento) return comprimento;

  return null;
}
