/**
 * Interpreta quantidades escritas por extenso em português (comum em fichas).
 * Cobre unidades, dezenas, centenas compostas e frações usuais (meio, 1/2).
 */

import { normalizarTexto, parseNumeroBr } from '@/lib/importacao/texto';

const UNIDADES: Record<string, number> = {
  zero: 0,
  um: 1,
  uma: 1,
  dois: 2,
  duas: 2,
  tres: 3,
  quatro: 4,
  cinco: 5,
  seis: 6,
  sete: 7,
  oito: 8,
  nove: 9,
};

const ESPECIAIS: Record<string, number> = {
  dez: 10,
  onze: 11,
  doze: 12,
  treze: 13,
  quatorze: 14,
  catorze: 14,
  quinze: 15,
  dezesseis: 16,
  dezasseis: 16,
  dezessete: 17,
  dezassete: 17,
  dezoito: 18,
  dezenove: 19,
  dezanove: 19,
};

const DEZENAS: Record<string, number> = {
  vinte: 20,
  trinta: 30,
  quarenta: 40,
  cinquenta: 50,
  sessenta: 60,
  setenta: 70,
  oitenta: 80,
  noventa: 90,
};

const CENTENAS: Record<string, number> = {
  cem: 100,
  cento: 100,
  duzentos: 200,
  duzentas: 200,
  trezentos: 300,
  trezentas: 300,
  quatrocentos: 400,
  quatrocentas: 400,
  quinhentos: 500,
  quinhentas: 500,
  seiscentos: 600,
  seiscentas: 600,
  setecentos: 700,
  setecentas: 700,
  oitocentos: 800,
  oitocentas: 800,
  novecentos: 900,
  novecentas: 900,
};

const FRACOES: Record<string, number> = {
  meio: 0.5,
  meia: 0.5,
};

function tokenNumero(token: string): number | null {
  if (token in UNIDADES) return UNIDADES[token];
  if (token in ESPECIAIS) return ESPECIAIS[token];
  if (token in DEZENAS) return DEZENAS[token];
  if (token in CENTENAS) return CENTENAS[token];
  if (token in FRACOES) return FRACOES[token];
  if (token === 'mil') return 1000;
  return null;
}

function parseFracaoSimbolica(texto: string): number | null {
  const m = texto.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (!m) return null;
  const num = Number(m[1]);
  const den = Number(m[2]);
  if (!Number.isFinite(num) || !Number.isFinite(den) || den === 0) return null;
  return num / den;
}

/**
 * Converte texto por extenso em número.
 * Exemplos: "quatrocentos" → 400, "vinte e tres" → 23, "meio" → 0.5
 */
export function parseNumeroPorExtenso(valor: string): number | null {
  if (valor == null) return null;
  const bruto = String(valor).trim();
  if (!bruto) return null;

  const fracao = parseFracaoSimbolica(bruto.replace(/\s/g, ''));
  if (fracao != null) return fracao;

  const norm = normalizarTexto(bruto)
    .replace(/,/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!norm) return null;

  // Remove "e" conectivos sem alterar tokens numéricos
  const tokens = norm.split(' ').filter((t) => t && t !== 'e');
  if (tokens.length === 0) return null;

  // Se algum token não é palavra numérica conhecida, falha (exceto mil no meio)
  let total = 0;
  let atual = 0;
  let algumToken = false;

  for (const token of tokens) {
    const n = tokenNumero(token);
    if (n == null) return null;
    algumToken = true;

    if (token === 'mil') {
      if (atual === 0) atual = 1;
      total += atual * 1000;
      atual = 0;
      continue;
    }

    // Centenas / dezenas / unidades se acumulam (ex.: quatrocentos e cinquenta)
    if (n >= 100) {
      atual += n;
    } else if (n >= 20 || (n >= 10 && n < 20)) {
      atual += n;
    } else {
      atual += n;
    }
  }

  if (!algumToken) return null;
  total += atual;
  return total > 0 || tokens.some((t) => t === 'zero' || t in FRACOES) ? total : null;
}

/**
 * Tenta fração simbólica, número BR ou por extenso.
 * Não interpreta células que misturam quantidade + unidade (use separarQuantidadeUnidade).
 */
export function parseQuantidadeFlexivel(valor: string): number | null {
  if (valor == null) return null;
  const texto = String(valor).trim();
  if (!texto) return null;

  // Fração antes do parse numérico — senão "1/4" vira "14"
  const fracao = parseFracaoSimbolica(texto.replace(/\s/g, ''));
  if (fracao != null) return fracao;

  const numerico = parseNumeroBr(texto);
  if (numerico != null) return numerico;

  return parseNumeroPorExtenso(texto);
}
