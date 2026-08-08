import { normalizarTexto } from '@/lib/importacao/texto';

const STORAGE_PREFIX = 'custocerto:importacao-palavras-embalagem:';

export const PALAVRAS_EMBALAGEM_SUGERIDAS = [
  'Embalagem',
  'Pote',
  'Pote Kraft',
  'Tampa',
  'Tampa PET',
  'Tampa Rosca',
  'Tampa Flip',
  'Tampa Copo',
  'Tampa Marmita',
  'Caixa',
  'Caixinha',
  'Caixa Kraft',
  'Caixa Delivery',
  'Caixa Pizza',
  'Caixa Hambúrguer',
  'Caixa Doce',
  'Sacola',
  'Saco',
  'Blister',
  'Bandeja',
  'Bandeja Alumínio',
  'Bandeja Isopor',
  'Forma Alumínio',
  'Forma Papel',
  'Bowl',
  'Marmita',
  'Marmitex',
  'Copo',
  'Copo 200 ml',
  'Copo 300 ml',
  'Copo 500 ml',
  'Garrafa',
  'Garfo',
  'Faca',
  'Mexedor',
  'Colher',
  'Canudo',
  'Etiqueta',
  'Adesivo',
  'Guardanapo',
  'Papel Manteiga',
  'Papel Seda',
  'Filme PVC',
  'Filme plástico',
  'Papel Alumínio',
  'Papel alumínio',
] as const;

export type PreferenciaPalavrasEmbalagem = {
  palavras: string[];
  atualizadoEm: string;
};

function storageKey(tenantId: string): string {
  return `${STORAGE_PREFIX}${tenantId}`;
}

export function normalizarPalavraEmbalagem(valor: string): string {
  return normalizarTexto(valor).trim();
}

export function carregarPalavrasEmbalagem(
  tenantId: string | null | undefined,
): string[] {
  if (!tenantId || typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(storageKey(tenantId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PreferenciaPalavrasEmbalagem;
    if (!Array.isArray(parsed.palavras)) return [];
    return deduplicarPalavras(parsed.palavras.map(String));
  } catch {
    return [];
  }
}

export function salvarPalavrasEmbalagem(
  tenantId: string | null | undefined,
  palavras: string[],
): void {
  if (!tenantId || typeof window === 'undefined') return;
  try {
    const payload: PreferenciaPalavrasEmbalagem = {
      palavras: deduplicarPalavras(palavras),
      atualizadoEm: new Date().toISOString(),
    };
    localStorage.setItem(storageKey(tenantId), JSON.stringify(payload));
  } catch {
    /* quota / private mode */
  }
}

export function deduplicarPalavras(palavras: string[]): string[] {
  const vistos = new Set<string>();
  const out: string[] = [];
  for (const p of palavras) {
    const limpa = p.trim();
    if (!limpa) continue;
    const chave = normalizarPalavraEmbalagem(limpa);
    if (!chave || vistos.has(chave)) continue;
    vistos.add(chave);
    out.push(limpa);
  }
  return out;
}
