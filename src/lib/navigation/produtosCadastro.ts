import type { TipoProdutoCadastro } from '@/lib/products/productTypePresentation';

const STORAGE_KEY = 'custocerto:produtos-cadastro-pendente';

export type CadastroProdutoPendente = {
  tipoCadastro: TipoProdutoCadastro;
};

export function solicitarCadastroProduto(pendente: CadastroProdutoPendente): void {
  if (typeof window === 'undefined') return;
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(pendente));
}

export function consumirCadastroProdutoPendente(): CadastroProdutoPendente | null {
  if (typeof window === 'undefined') return null;
  const raw = sessionStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  sessionStorage.removeItem(STORAGE_KEY);
  try {
    return JSON.parse(raw) as CadastroProdutoPendente;
  } catch {
    return null;
  }
}
