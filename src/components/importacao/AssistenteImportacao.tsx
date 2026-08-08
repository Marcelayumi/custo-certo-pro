import { CheckCircle2, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';

type AssistenteImportacaoProps = {
  /** Uma ou mais frases curtas do assistente (somente UX). */
  mensagem: string | readonly string[];
  semantico?: 'positive' | 'attention' | 'neutral';
  className?: string;
};

/**
 * Orientação compacta no estilo Assistente Inteligente (somente leitura).
 */
export function AssistenteImportacao({
  mensagem,
  semantico = 'attention',
  className,
}: AssistenteImportacaoProps) {
  const Icone = semantico === 'positive' ? CheckCircle2 : Sparkles;
  const estilos = {
    positive: 'border-positive-surface-foreground/30 bg-positive-surface/40',
    attention: 'border-attention-surface-foreground/30 bg-attention-surface/40',
    neutral: 'border-neutral-surface-foreground/30 bg-neutral-surface/40',
  } as const;

  const linhas = (Array.isArray(mensagem) ? mensagem : [mensagem]).filter(Boolean);

  return (
    <div
      className={cn(
        'flex gap-3 rounded-lg border px-4 py-3 text-sm leading-relaxed',
        estilos[semantico],
        className,
      )}
    >
      <Icone
        size={18}
        className={cn(
          'mt-0.5 shrink-0',
          semantico === 'positive' ? 'text-positive-surface-foreground' : 'text-primary',
        )}
        aria-hidden
      />
      <div className="space-y-1 text-foreground">
        {linhas.map((linha) => (
          <p key={linha}>{linha}</p>
        ))}
      </div>
    </div>
  );
}
