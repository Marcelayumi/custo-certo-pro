import { normalizarTexto } from '@/lib/importacao/texto';



const STOPWORDS = new Set([

  'de',

  'da',

  'do',

  'das',

  'dos',

  'e',

  'a',

  'o',

  'as',

  'os',

  'com',

  'para',

  'em',

]);



/** Tokens significativos do nome (sem acento, sem stopwords). */

export function tokensNomeProduto(nome: string): string[] {

  return normalizarTexto(nome)

    .split(/\s+/)

    .filter((t) => t.length > 0 && !STOPWORDS.has(t));

}



/**

 * Similaridade Jaccard entre conjuntos de tokens (0–1).

 * Ex.: "Torta de Limão" × "Torta Limão" → 1.

 */

export function similaridadeJaccardNomes(a: string, b: string): number {

  const ta = new Set(tokensNomeProduto(a));

  const tb = new Set(tokensNomeProduto(b));

  if (ta.size === 0 || tb.size === 0) return 0;

  let inter = 0;

  for (const t of ta) {

    if (tb.has(t)) inter += 1;

  }

  const union = ta.size + tb.size - inter;

  return union === 0 ? 0 : inter / union;

}



/**

 * True quando os nomes são MUITO parecidos, mas não idênticos após normalização.

 * Evita criar "Torta Limão" se já existe "Torta de Limão".

 */

export function saoNomesSemelhantes(a: string, b: string): boolean {

  const na = normalizarTexto(a);

  const nb = normalizarTexto(b);

  if (!na || !nb) return false;

  if (na === nb) return false;



  const jaccard = similaridadeJaccardNomes(a, b);

  if (jaccard >= 0.75) return true;



  const ca = tokensNomeProduto(a).join('');

  const cb = tokensNomeProduto(b).join('');

  if (ca.length >= 4 && cb.length >= 4) {

    if (ca === cb) return true;

    if (ca.includes(cb) || cb.includes(ca)) return true;

  }



  return false;

}



export type RefNomeId = { id: string; nome: string };



/** Melhor candidato semelhante (maior Jaccard). */

export function encontrarNomeSemelhante(

  nome: string,

  existentes: RefNomeId[],

): RefNomeId | undefined {

  const norm = normalizarTexto(nome);

  if (!norm) return undefined;



  let melhor: { ref: RefNomeId; score: number } | undefined;

  for (const ref of existentes) {

    if (normalizarTexto(ref.nome) === norm) continue;

    if (!saoNomesSemelhantes(nome, ref.nome)) continue;

    const score = similaridadeJaccardNomes(nome, ref.nome);

    if (!melhor || score > melhor.score) {

      melhor = { ref, score };

    }

  }

  return melhor?.ref;

}


