/**
 * Heurísticas de nome para Classificação Inteligente.
 * Complementam a estrutura (uso em fichas) — nunca a substituem.
 */

import { normalizarTexto } from '@/lib/importacao/texto';

const TERMOS_BASE = [
  'ganache',
  'recheio',
  'molho',
  'massa',
  'creme',
  'caldo',
  'cobertura',
  'calda',
  'brigadeiro de leite',
  'base ',
  'preparo ',
  'farofa',
] as const;

const TERMOS_DOCE = [
  'brigadeiro',
  'beijinho',
  'bolo',
  'brownie',
  'cupcake',
  'torta',
  'pudim',
  'mousse',
  'pave',
  'pavê',
  'trufa',
  'bombom',
  'alfajor',
  'cookie',
  'donut',
  'sonho',
  'quindim',
  'cocada',
  'doce de',
  'chocolate',
  'churros',
  'waffle',
  'panqueca doce',
  'banoffee',
  'cheesecake',
  'red velvet',
  'prestigio',
  'prestígio',
  'ninho',
  'morango',
  'doce',
] as const;

const TERMOS_SALGADO = [
  'coxinha',
  'pastel',
  'esfiha',
  'empada',
  'quiche',
  'pao de queijo',
  'pão de queijo',
  'risoles',
  'kibe',
  'enroladinho',
  'salgado',
  'pizza',
  'hamburguer',
  'hambúrguer',
  'hot dog',
  'croquete',
  'bolinho de',
  'empadão',
  'empadao',
  'folhado',
  'salsicha',
  'mini pizza',
  'sanduiche',
  'sanduíche',
] as const;

const TERMOS_REVENDA = [
  'coca-cola',
  'coca cola',
  'pepsi',
  'fanta',
  'guarana',
  'guaraná',
  'sprite',
  'agua mineral',
  'água mineral',
  'suco del valle',
  'del valle',
  'red bull',
  'refrigerante',
  'cerveja',
  'água com gas',
  'agua com gas',
  'tonica',
  'tônica',
  'energético',
  'energetico',
] as const;

function nomeContemTermo(nomeNorm: string, termos: readonly string[]): string | null {
  for (const t of termos) {
    const tn = normalizarTexto(t);
    if (!tn) continue;
    if (nomeNorm === tn || nomeNorm.includes(tn)) return t;
  }
  return null;
}

export function nomeSugereBaseProducaoHeuristica(nome: string): string | null {
  return nomeContemTermo(normalizarTexto(nome), TERMOS_BASE);
}

export function nomeSugereDoce(nome: string): string | null {
  return nomeContemTermo(normalizarTexto(nome), TERMOS_DOCE);
}

export function nomeSugereSalgado(nome: string): string | null {
  return nomeContemTermo(normalizarTexto(nome), TERMOS_SALGADO);
}

export function nomeSugereRevenda(nome: string): string | null {
  return nomeContemTermo(normalizarTexto(nome), TERMOS_REVENDA);
}
