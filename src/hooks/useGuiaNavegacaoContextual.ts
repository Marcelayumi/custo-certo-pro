import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ATRASO_SCROLL_GUIA_MS,
  CLASSE_DESTAQUE_GUIA_CONTEXTUAL,
  DURACAO_DESTAQUE_GUIA_MS,
  DURACAO_POPOVER_GUIA_MS,
  NAVEGACAO_CONTEXTUAL_QUERY,
  consumirNavegacaoContextual,
  limparFocoDaUrl,
  type DestinoContextual,
  type NavegacaoContextual,
} from '@/lib/navigation/navegacaoContextual';

type UseGuiaNavegacaoContextualOptions = {
  destino: DestinoContextual;
  /** Valores de `foco` que disparam este guia. */
  focosAceitos: string[];
  /**
   * Se true, ainda dispara quando houver `foco` na URL mesmo sem payload no storage
   * (útil para rotas simples como `?foco=media-vendas`).
   */
  aceitarFocoSemPayload?: boolean;
  onAtivar?: (contexto: NavegacaoContextual | null, foco: string) => void;
};

type UseGuiaNavegacaoContextualResult = {
  tick: number;
  contexto: NavegacaoContextual | null;
  destacar: boolean;
  popoverAberto: boolean;
  setPopoverAberto: (aberto: boolean) => void;
  classeDestaque: string;
};

/**
 * Consome navegação contextual (sessionStorage + query `foco`) e dispara um tick
 * para a tela destino aplicar scroll/destaque/orientação.
 */
export function useGuiaNavegacaoContextual({
  destino,
  focosAceitos,
  aceitarFocoSemPayload = false,
  onAtivar,
}: UseGuiaNavegacaoContextualOptions): UseGuiaNavegacaoContextualResult {
  const [searchParams, setSearchParams] = useSearchParams();
  const [tick, setTick] = useState(0);
  const [contexto, setContexto] = useState<NavegacaoContextual | null>(null);
  const [destacar, setDestacar] = useState(false);
  const [popoverAberto, setPopoverAberto] = useState(false);

  useEffect(() => {
    const foco = searchParams.get(NAVEGACAO_CONTEXTUAL_QUERY);
    if (!foco || !focosAceitos.includes(foco)) return;

    const nav = consumirNavegacaoContextual(destino, focosAceitos);
    if (!nav && !aceitarFocoSemPayload) {
      limparFocoDaUrl(searchParams, setSearchParams);
      return;
    }

    limparFocoDaUrl(searchParams, setSearchParams);
    setContexto(nav);
    setTick((valor) => valor + 1);
    onAtivar?.(nav, foco);
    // onAtivar intencionalmente omitido das deps — callback de ativação one-shot
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, setSearchParams, destino, focosAceitos.join('|'), aceitarFocoSemPayload]);

  useEffect(() => {
    if (tick === 0) return;

    const iniciar = window.setTimeout(() => {
      setDestacar(true);
      setPopoverAberto(true);
    }, ATRASO_SCROLL_GUIA_MS);

    const limparDestaque = window.setTimeout(() => {
      setDestacar(false);
    }, ATRASO_SCROLL_GUIA_MS + DURACAO_DESTAQUE_GUIA_MS);

    const limparPopover = window.setTimeout(() => {
      setPopoverAberto(false);
    }, ATRASO_SCROLL_GUIA_MS + DURACAO_POPOVER_GUIA_MS);

    return () => {
      window.clearTimeout(iniciar);
      window.clearTimeout(limparDestaque);
      window.clearTimeout(limparPopover);
    };
  }, [tick]);

  return {
    tick,
    contexto,
    destacar,
    popoverAberto,
    setPopoverAberto,
    classeDestaque: CLASSE_DESTAQUE_GUIA_CONTEXTUAL,
  };
}
