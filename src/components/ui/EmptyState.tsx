import { LucideIcon } from 'lucide-react';
import { Button } from './button';
import { cn } from '@/lib/utils';

interface EmptyStateProps {
  icon: LucideIcon;
  titulo: string;
  descricao: string;
  acao?: {
    label: string;
    onClick: () => void;
  };
  /** page: estado vazio de tela inteira. inline: listas/tabs dentro da página. */
  variant?: 'page' | 'inline';
  className?: string;
}

export function EmptyState({
  icon: Icon,
  titulo,
  descricao,
  acao,
  variant = 'page',
  className,
}: EmptyStateProps) {
  const isInline = variant === 'inline';

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center animate-fade-in',
        isInline ? 'px-4 py-8' : 'px-4 py-12',
        className,
      )}
    >
      <div
        className={cn(
          'rounded-full bg-muted flex items-center justify-center mb-4',
          isInline ? 'h-12 w-12' : 'h-16 w-16',
        )}
      >
        <Icon className="text-muted-foreground" size={isInline ? 22 : 28} aria-hidden />
      </div>
      <h3 className="font-display font-semibold text-foreground mb-2">{titulo}</h3>
      <p
        className={cn(
          'text-sm text-muted-foreground max-w-sm',
          acao ? 'mb-6' : 'mb-0',
        )}
      >
        {descricao}
      </p>
      {acao ? (
        <Button onClick={acao.onClick} size={isInline ? 'sm' : 'default'}>
          {acao.label}
        </Button>
      ) : null}
    </div>
  );
}
