import type { ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { cn } from '@/lib/utils';

const estilos = {
  positive: 'bg-positive-surface text-positive-surface-foreground border-positive-surface-foreground/30',
  attention: 'bg-attention-surface text-attention-surface-foreground border-attention-surface-foreground/30',
  critical: 'bg-critical-surface text-critical-surface-foreground border-critical-surface-foreground/30',
  neutral: 'bg-neutral-surface text-neutral-surface-foreground border-neutral-surface-foreground/30',
} as const;

type FeedbackPrecificacaoProps = {
  semantico: keyof typeof estilos;
  titulo?: string;
  texto: string;
  destaque?: boolean;
};

function IconeFeedback({ semantico }: { semantico: keyof typeof estilos }) {
  const tamanho = 22;
  if (semantico === 'positive') return <CheckCircle2 size={tamanho} className="shrink-0" />;
  if (semantico === 'critical') return <AlertTriangle size={tamanho} className="shrink-0" />;
  return <Info size={tamanho} className="shrink-0" />;
}

export function FeedbackPrecificacao({
  semantico,
  titulo,
  texto,
  destaque = false,
}: FeedbackPrecificacaoProps) {
  return (
    <Alert
      className={cn(
        estilos[semantico],
        'border',
        destaque && semantico === 'positive' && 'p-5',
      )}
    >
      <IconeFeedback semantico={semantico} />
      {titulo ? (
        <AlertTitle className={cn(destaque && 'text-base font-semibold')}>{titulo}</AlertTitle>
      ) : null}
      <AlertDescription className={cn('text-sm leading-relaxed', destaque && 'text-sm')}>
        {texto}
      </AlertDescription>
    </Alert>
  );
}

export function AvisoImportantePrecificacao({
  children,
  compact = false,
}: {
  children: ReactNode;
  compact?: boolean;
}) {
  if (compact) {
    return (
      <div className="rounded-md border border-attention-surface-foreground/25 bg-attention-surface/30 px-3 py-2">
        <div className="text-xs text-muted-foreground leading-snug space-y-0.5">{children}</div>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-attention-surface-foreground/30 bg-attention-surface/60 p-4 space-y-2">
      <p className="text-sm font-semibold text-attention-surface-foreground flex items-center gap-2">
        <AlertTriangle size={18} className="shrink-0" aria-hidden />
        IMPORTANTE
      </p>
      <div className="text-sm text-muted-foreground leading-relaxed space-y-2">{children}</div>
    </div>
  );
}
