import type { ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type BannerErroProps = {
  mensagem: ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
};

/**
 * Banner de erro/offline padrão (categoria Crítico).
 * Usar em falhas de carga de dados nas páginas.
 */
export function BannerErro({
  mensagem,
  onRetry,
  retryLabel = 'Tentar novamente',
  className,
}: BannerErroProps) {
  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm sm:flex-row sm:items-center',
        className,
      )}
      role="alert"
    >
      <div className="flex flex-1 items-start gap-2">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden />
        <p className="text-destructive">{mensagem}</p>
      </div>
      {onRetry ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0 border-destructive/40"
          onClick={onRetry}
        >
          {retryLabel}
        </Button>
      ) : null}
    </div>
  );
}
