import { Card, CardContent } from '@/components/ui/card';
import { type ProgressoPortfolioVenda } from '@/lib/precificacao/painelPrecificacao';
import { cn } from '@/lib/utils';

type ProgressoPortfolioPrecificacaoProps = {
  progresso: ProgressoPortfolioVenda;
};

export function ProgressoPortfolioPrecificacao({ progresso }: ProgressoPortfolioPrecificacaoProps) {
  if (progresso.total === 0) return null;

  return (
    <Card className="border-border/50 bg-muted/10 shadow-none">
      <CardContent className="px-4 py-2">
        <div className="max-w-[85%] space-y-1">
          <p className="text-xs font-medium text-muted-foreground">Seu progresso</p>

          <p className="text-sm font-semibold leading-snug text-foreground">
            {progresso.prontos} de {progresso.total} produtos prontos para venda
          </p>

          <p className="text-right text-xs tabular-nums text-muted-foreground">
            {progresso.percentual}%
          </p>

          <div
            className="h-1 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-valuenow={progresso.percentual}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${progresso.percentual}% do portfólio pronto para venda`}
          >
            <div
              className={cn(
                'h-full rounded-full bg-positive-surface-foreground/70 transition-[width] duration-500 ease-out',
              )}
              style={{ width: `${progresso.percentual}%` }}
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
