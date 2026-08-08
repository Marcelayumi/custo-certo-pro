import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CircleHelp, Sparkles } from 'lucide-react';
import { useIsMobile } from '@/hooks/use-mobile';
import { cn } from '@/lib/utils';

export type ItemExemploTooltipAjuda = {
  label: string;
  valor: string;
};

/** Conteúdo reutilizável do Tooltip do Assistente Inteligente. */
export type ConteudoTooltipAjuda = {
  titulo: string;
  texto: string;
  exemplo?: string;
  /** Lista de exemplos práticos (bullets). */
  exemplos?: string[];
  complemento?: string;
  exemploItens?: ItemExemploTooltipAjuda[];
  rodape?: string;
};

type TooltipAjudaProps = ConteudoTooltipAjuda & {
  className?: string;
  iconClassName?: string;
  side?: 'top' | 'right' | 'bottom' | 'left';
};

type PosicaoTooltip = {
  top: number;
  left: number;
  transform: string;
};

const DELAY_ABRIR_MS = 180;
const DELAY_FECHAR_MS = 200;

const classesConteudo =
  'w-[min(calc(100vw-2rem),320px)] max-w-[320px] rounded-xl border border-border/70 bg-card px-4 py-3.5 text-xs leading-relaxed shadow-md';

function CorpoTooltipAssistente({
  titulo,
  texto,
  exemplo,
  exemplos,
  complemento,
  exemploItens,
  rodape,
}: ConteudoTooltipAjuda) {
  const paragrafos = texto.split('\n\n').filter(Boolean);
  const complementos = complemento?.split('\n\n').filter(Boolean) ?? [];

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-1.5 text-primary">
        <Sparkles size={14} strokeWidth={1.75} className="shrink-0" aria-hidden />
        <span className="text-[11px] font-semibold tracking-wide">Assistente Inteligente</span>
      </div>

      <p className="text-sm font-semibold leading-snug text-foreground">{titulo}</p>

      <div className="space-y-2 text-muted-foreground">
        {paragrafos.map((paragrafo) => (
          <p key={paragrafo}>{paragrafo}</p>
        ))}
      </div>

      {exemplos && exemplos.length > 0 ? (
        <div className="space-y-1.5">
          <p className="font-medium text-foreground">Exemplos:</p>
          <ul className="space-y-1 text-muted-foreground">
            {exemplos.map((item) => (
              <li key={item} className="flex gap-1.5">
                <span className="text-muted-foreground/70" aria-hidden>
                  •
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {exemploItens && exemploItens.length > 0 ? (
        <div className="space-y-1.5 rounded-lg bg-muted/45 px-3 py-2.5">
          <p className="font-medium text-foreground">Exemplo:</p>
          <dl className="space-y-1">
            {exemploItens.map((item) => (
              <div key={item.label} className="flex items-baseline justify-between gap-3">
                <dt className="text-muted-foreground">{item.label}</dt>
                <dd className="font-medium text-foreground tabular-nums">{item.valor}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : null}

      {!exemplos?.length && !exemploItens?.length && exemplo ? (
        <div className="space-y-1.5 rounded-lg bg-muted/45 px-3 py-2.5">
          <p className="font-medium text-foreground">Exemplo:</p>
          <p className="text-muted-foreground">{exemplo}</p>
        </div>
      ) : null}

      {complementos.length > 0 ? (
        <div className="space-y-2 text-muted-foreground">
          {complementos.map((paragrafo) => (
            <p key={paragrafo}>{paragrafo}</p>
          ))}
        </div>
      ) : null}

      {rodape ? (
        <p className="border-t border-border/50 pt-2 text-[11px] text-muted-foreground/90">{rodape}</p>
      ) : null}
    </div>
  );
}

function calcularPosicao(
  rect: DOMRect,
  side: NonNullable<TooltipAjudaProps['side']>,
): PosicaoTooltip {
  const gap = 8;
  switch (side) {
    case 'bottom':
      return {
        top: rect.bottom + gap,
        left: rect.left + rect.width / 2,
        transform: 'translateX(-50%)',
      };
    case 'left':
      return {
        top: rect.top + rect.height / 2,
        left: rect.left - gap,
        transform: 'translate(-100%, -50%)',
      };
    case 'right':
      return {
        top: rect.top + rect.height / 2,
        left: rect.right + gap,
        transform: 'translateY(-50%)',
      };
    case 'top':
    default:
      return {
        top: rect.top - gap,
        left: rect.left + rect.width / 2,
        transform: 'translate(-50%, -100%)',
      };
  }
}

/**
 * Tooltip do Assistente Inteligente — orientação contextual leve (hover/foco no desktop, toque no mobile).
 * Reutilizável em Margem, Markup, Rendimento, Custos, Metas etc.
 */
export function TooltipAjuda({
  titulo,
  texto,
  exemplo,
  exemplos,
  complemento,
  exemploItens,
  rodape,
  className,
  iconClassName,
  side = 'top',
}: TooltipAjudaProps) {
  const tooltipId = useId();
  const botaoRef = useRef<HTMLButtonElement>(null);
  const abrirTimerRef = useRef<number | null>(null);
  const fecharTimerRef = useRef<number | null>(null);
  const [aberto, setAberto] = useState(false);
  const [posicao, setPosicao] = useState<PosicaoTooltip | null>(null);
  const isMobile = useIsMobile();

  const conteudo: ConteudoTooltipAjuda = {
    titulo,
    texto,
    exemplo,
    exemplos,
    complemento,
    exemploItens,
    rodape,
  };

  const limparTimers = useCallback(() => {
    if (abrirTimerRef.current !== null) {
      window.clearTimeout(abrirTimerRef.current);
      abrirTimerRef.current = null;
    }
    if (fecharTimerRef.current !== null) {
      window.clearTimeout(fecharTimerRef.current);
      fecharTimerRef.current = null;
    }
  }, []);

  const atualizarPosicao = useCallback(() => {
    const rect = botaoRef.current?.getBoundingClientRect();
    if (!rect) return;
    setPosicao(calcularPosicao(rect, side));
  }, [side]);

  const abrirImediato = useCallback(() => {
    limparTimers();
    atualizarPosicao();
    setAberto(true);
  }, [atualizarPosicao, limparTimers]);

  const agendarAbrir = useCallback(() => {
    if (isMobile) return;
    if (fecharTimerRef.current !== null) {
      window.clearTimeout(fecharTimerRef.current);
      fecharTimerRef.current = null;
    }
    if (aberto) {
      atualizarPosicao();
      return;
    }
    if (abrirTimerRef.current !== null) return;
    abrirTimerRef.current = window.setTimeout(() => {
      abrirTimerRef.current = null;
      atualizarPosicao();
      setAberto(true);
    }, DELAY_ABRIR_MS);
  }, [aberto, atualizarPosicao, isMobile]);

  const agendarFechar = useCallback(() => {
    if (isMobile) return;
    if (abrirTimerRef.current !== null) {
      window.clearTimeout(abrirTimerRef.current);
      abrirTimerRef.current = null;
    }
    fecharTimerRef.current = window.setTimeout(() => setAberto(false), DELAY_FECHAR_MS);
  }, [isMobile]);

  useEffect(() => {
    if (!aberto) return;

    const reposicionar = () => atualizarPosicao();
    window.addEventListener('scroll', reposicionar, true);
    window.addEventListener('resize', reposicionar);
    return () => {
      window.removeEventListener('scroll', reposicionar, true);
      window.removeEventListener('resize', reposicionar);
    };
  }, [aberto, atualizarPosicao]);

  useEffect(() => {
    if (!aberto || !isMobile) return;

    const fecharAoClicarFora = (event: MouseEvent | TouchEvent) => {
      const alvo = event.target as Node;
      if (botaoRef.current?.contains(alvo)) return;
      const tooltip = document.getElementById(tooltipId);
      if (tooltip?.contains(alvo)) return;
      setAberto(false);
    };

    document.addEventListener('mousedown', fecharAoClicarFora);
    document.addEventListener('touchstart', fecharAoClicarFora);
    return () => {
      document.removeEventListener('mousedown', fecharAoClicarFora);
      document.removeEventListener('touchstart', fecharAoClicarFora);
    };
  }, [aberto, isMobile, tooltipId]);

  useEffect(() => () => limparTimers(), [limparTimers]);

  const painel =
    aberto && posicao
      ? createPortal(
          <div
            id={tooltipId}
            role="tooltip"
            className={cn('pointer-events-auto fixed z-[200]', classesConteudo, className)}
            style={{
              top: posicao.top,
              left: posicao.left,
              transform: posicao.transform,
            }}
            onMouseEnter={!isMobile ? abrirImediato : undefined}
            onMouseLeave={!isMobile ? agendarFechar : undefined}
          >
            <CorpoTooltipAssistente {...conteudo} />
          </div>,
          document.body,
        )
      : null;

  return (
    <>
      <button
        ref={botaoRef}
        type="button"
        className={cn(
          'inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-primary hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
          iconClassName,
        )}
        aria-label={`Assistente Inteligente: ${titulo}`}
        aria-expanded={aberto}
        aria-describedby={aberto ? tooltipId : undefined}
        onMouseEnter={!isMobile ? agendarAbrir : undefined}
        onMouseLeave={!isMobile ? agendarFechar : undefined}
        onFocus={!isMobile ? agendarAbrir : undefined}
        onBlur={!isMobile ? agendarFechar : undefined}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          if (!isMobile) return;
          if (aberto) {
            setAberto(false);
            return;
          }
          abrirImediato();
        }}
      >
        <CircleHelp size={14} strokeWidth={1.75} aria-hidden />
      </button>
      {painel}
    </>
  );
}

/** Alias semântico para o padrão futuro do CustoCerto. */
export const TooltipAssistenteInteligente = TooltipAjuda;
