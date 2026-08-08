import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

type AvisoEdicaoPosteriorProps = {
  children: ReactNode;
  className?: string;
};

/** Orientação secundária: dados podem ser alterados depois na tela indicada. */
export function AvisoEdicaoPosterior({ children, className }: AvisoEdicaoPosteriorProps) {
  return (
    <p
      className={cn(
        'text-xs text-muted-foreground leading-relaxed border-t border-border/60 pt-3',
        className,
      )}
    >
      {children}
    </p>
  );
}

type ListaCustosSalvosSessaoProps = {
  nomes: string[];
  className?: string;
};

export function ListaCustosSalvosSessao({ nomes, className }: ListaCustosSalvosSessaoProps) {
  if (nomes.length === 0) return null;
  return (
    <ul className={cn('space-y-1 rounded-md border bg-muted/20 px-3 py-2', className)}>
      {nomes.map((nome, i) => (
        <li key={`${nome}-${i}`} className="flex items-center gap-2 text-xs text-foreground">
          <Check size={12} className="text-positive-surface-foreground shrink-0" aria-hidden />
          {nome}
        </li>
      ))}
    </ul>
  );
}
