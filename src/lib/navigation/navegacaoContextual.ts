/**
 * Navegação contextual do CustoCerto.
 *
 * Padrão oficial:
 * Origem → Navegação → Scroll suave → Destaque temporário → Orientação curta → Resolução no ponto certo.
 *
 * Persistência em sessionStorage (payload rico) + query `foco` (disparo na tela destino).
 */

export const NAVEGACAO_CONTEXTUAL_QUERY = 'foco';

export type OrigemContextual =
  | 'dashboard'
  | 'relatorios'
  | 'assistente'
  | 'metas'
  | 'menu'
  | string;

export type DestinoContextual =
  | 'fichas-tecnicas'
  | 'custos'
  | 'precificacao'
  | 'ingredientes'
  | 'produtos'
  | 'relatorios';

export type TipoPendenciaContextual =
  | 'sem-ficha'
  | 'media-vendas'
  | 'prejuizo'
  | 'em-risco'
  | 'sem-preco'
  | 'outros'
  | 'custo-desatualizado'
  | 'margem-baixa'
  | 'margem-negativa';

export type NavegacaoContextual = {
  origem: OrigemContextual;
  pendencia: TipoPendenciaContextual;
  destino: DestinoContextual;
  /** Valor do query param `foco` usado para disparar o guia na tela destino. */
  foco: string;
  produtoIds?: string[];
  mensagemOrientacao?: string;
  mensagemContexto?: string;
  createdAt: number;
};

export type SolicitarNavegacaoContextualInput = Omit<NavegacaoContextual, 'createdAt' | 'foco'> & {
  foco?: string;
};

const STORAGE_KEY = 'custocerto:navegacao-contextual';

/** Classes visuais padrão para destaque guiado (âmbar / atenção). */
export const CLASSE_DESTAQUE_GUIA_CONTEXTUAL =
  'ring-2 ring-attention-surface-foreground/60 border-attention-surface-foreground/50 bg-attention-surface/20 shadow-[0_0_0_4px_hsla(43,90%,28%,0.12)] transition-shadow duration-300 animate-fade-in';

export const DURACAO_DESTAQUE_GUIA_MS = 3500;
export const DURACAO_POPOVER_GUIA_MS = 8000;
export const ATRASO_SCROLL_GUIA_MS = 120;

const FOCO_POR_PENDENCIA: Partial<Record<TipoPendenciaContextual, string>> = {
  'sem-ficha': 'sem-ficha',
  'media-vendas': 'media-vendas',
  prejuizo: 'assistente-prejuizo',
  'em-risco': 'assistente-prejuizo',
  'sem-preco': 'assistente-sem-preco',
  outros: 'outros',
  'custo-desatualizado': 'assistente-custo',
  'margem-baixa': 'assistente-margem',
  'margem-negativa': 'assistente-prejuizo',
};

const ROTA_POR_DESTINO: Record<DestinoContextual, string> = {
  'fichas-tecnicas': '/fichas-tecnicas',
  custos: '/custos',
  precificacao: '/precificacao',
  ingredientes: '/ingredientes',
  produtos: '/produtos',
  relatorios: '/relatorios',
};

function resolverFoco(input: SolicitarNavegacaoContextualInput): string {
  return input.foco ?? FOCO_POR_PENDENCIA[input.pendencia] ?? input.pendencia;
}

export function rotaComFoco(destino: DestinoContextual, foco: string): string {
  const base = ROTA_POR_DESTINO[destino];
  const params = new URLSearchParams({ [NAVEGACAO_CONTEXTUAL_QUERY]: foco });
  return `${base}?${params.toString()}`;
}

export function solicitarNavegacaoContextual(input: SolicitarNavegacaoContextualInput): string {
  const foco = resolverFoco(input);
  const payload: NavegacaoContextual = {
    ...input,
    foco,
    createdAt: Date.now(),
  };

  if (typeof window !== 'undefined') {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  }

  return rotaComFoco(input.destino, foco);
}

export function lerNavegacaoContextualPendente(): NavegacaoContextual | null {
  if (typeof window === 'undefined') return null;
  const raw = sessionStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as NavegacaoContextual;
  } catch {
    sessionStorage.removeItem(STORAGE_KEY);
    return null;
  }
}

/**
 * Consome a navegação pendente se o destino (e opcionalmente o foco) coincidirem.
 * Remove o payload do storage apenas quando houver match.
 */
export function consumirNavegacaoContextual(
  destino: DestinoContextual,
  focoEsperado?: string | string[],
): NavegacaoContextual | null {
  const pendente = lerNavegacaoContextualPendente();
  if (!pendente || pendente.destino !== destino) return null;

  if (focoEsperado) {
    const esperados = Array.isArray(focoEsperado) ? focoEsperado : [focoEsperado];
    if (!esperados.includes(pendente.foco)) return null;
  }

  if (typeof window !== 'undefined') {
    sessionStorage.removeItem(STORAGE_KEY);
  }

  return pendente;
}

export function limparNavegacaoContextual(): void {
  if (typeof window === 'undefined') return;
  sessionStorage.removeItem(STORAGE_KEY);
}

export function limparFocoDaUrl(
  searchParams: URLSearchParams,
  setSearchParams: (next: URLSearchParams, opts?: { replace?: boolean }) => void,
): void {
  if (!searchParams.has(NAVEGACAO_CONTEXTUAL_QUERY)) return;
  const next = new URLSearchParams(searchParams);
  next.delete(NAVEGACAO_CONTEXTUAL_QUERY);
  setSearchParams(next, { replace: true });
}
