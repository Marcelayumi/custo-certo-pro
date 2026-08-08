import type { DiagnosticoAutomatico } from '@/lib/precificacao/assistentePrecificacao';
import { cn } from '@/lib/utils';

const estilos = {
  positive: 'border-positive-surface-foreground/25 bg-positive-surface/25',
  attention: 'border-attention-surface-foreground/25 bg-attention-surface/25',
  critical: 'border-critical-surface-foreground/25 bg-critical-surface/25',
  neutral: 'border-neutral-surface-foreground/20 bg-neutral-surface/20',
} as const;

type DiagnosticosAutomaticosProps = {
  diagnosticos: DiagnosticoAutomatico[];
};

export function DiagnosticosAutomaticos({ diagnosticos }: DiagnosticosAutomaticosProps) {
  if (diagnosticos.length === 0) return null;

  return (
    <div className="space-y-2">
      {diagnosticos.map((item) => (
        <p
          key={item.id}
          className={cn(
            'rounded-lg border px-4 py-3 text-sm leading-relaxed',
            estilos[item.semantico],
          )}
        >
          {item.mensagem}
        </p>
      ))}
    </div>
  );
}
