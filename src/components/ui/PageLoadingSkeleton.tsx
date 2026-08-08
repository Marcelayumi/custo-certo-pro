import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

type PageLoadingSkeletonProps = {
  /** cards: grade de cards (padrão). blocks: blocos empilhados (relatórios/custos). */
  variant?: 'cards' | 'blocks';
  className?: string;
};

/**
 * Skeleton de carregamento padrão das páginas do app.
 * Mantém altura estável e evita piscadas entre telas.
 */
export function PageLoadingSkeleton({
  variant = 'cards',
  className,
}: PageLoadingSkeletonProps) {
  if (variant === 'blocks') {
    return (
      <div className={cn('space-y-6 animate-fade-in', className)} aria-busy="true" aria-live="polite">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-80 max-w-full" />
        <Skeleton className="h-40 w-full" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className={cn('space-y-6 animate-fade-in', className)} aria-busy="true" aria-live="polite">
      <Skeleton className="h-8 w-48" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-32 w-full" />
        ))}
      </div>
    </div>
  );
}
