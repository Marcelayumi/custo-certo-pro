import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type PageHeaderProps = {
  titulo: string;
  descricao?: string;
  acao?: ReactNode;
  className?: string;
};

/**
 * Cabeçalho padrão das páginas autenticadas do CustoCerto.
 * Garante tipografia, espaçamento e alinhamento consistentes.
 */
export function PageHeader({ titulo, descricao, acao, className }: PageHeaderProps) {
  return (
    <div
      className={cn(
        acao
          ? 'flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'
          : undefined,
        className,
      )}
    >
      <div className="min-w-0 space-y-1">
        <h1 className="page-header">{titulo}</h1>
        {descricao ? (
          <p className="max-w-2xl text-sm text-muted-foreground">{descricao}</p>
        ) : null}
      </div>
      {acao ? <div className="shrink-0">{acao}</div> : null}
    </div>
  );
}
