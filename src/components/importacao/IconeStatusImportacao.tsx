import { AlertTriangle, Check, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export type NivelStatusImportacao = 'ok' | 'atencao' | 'bloqueio';

/**
 * Padronização visual da Central de Importação:
 * ✓ resolvido · ⚠ confirmação · ✕ impede continuar
 */
export function IconeStatusImportacao({
  nivel,
  className,
  size = 14,
}: {
  nivel: NivelStatusImportacao;
  className?: string;
  size?: number;
}) {
  if (nivel === 'ok') {
    return (
      <Check
        size={size}
        className={cn('shrink-0 text-positive-surface-foreground', className)}
        aria-hidden
      />
    );
  }
  if (nivel === 'atencao') {
    return (
      <AlertTriangle
        size={size}
        className={cn('shrink-0 text-attention-surface-foreground', className)}
        aria-hidden
      />
    );
  }
  return (
    <X
      size={size}
      className={cn('shrink-0 text-critical-surface-foreground', className)}
      aria-hidden
    />
  );
}

export function classeTextoStatusImportacao(nivel: NivelStatusImportacao): string {
  if (nivel === 'ok') return 'text-positive-surface-foreground';
  if (nivel === 'atencao') return 'text-attention-surface-foreground';
  return 'text-critical-surface-foreground';
}
