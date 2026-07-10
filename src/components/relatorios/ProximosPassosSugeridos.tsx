import { useNavigate } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import type { ProximoPasso } from '@/lib/relatorios/proximosPassos';
import { cn } from '@/lib/utils';

const badgeSemantico = {
  positive: 'bg-positive-surface text-positive-surface-foreground border-positive-surface-foreground/30',
  attention: 'bg-attention-surface text-attention-surface-foreground border-attention-surface-foreground/30',
  neutral: 'bg-neutral-surface text-neutral-surface-foreground border-neutral-surface-foreground/30',
  critical: 'bg-critical-surface text-critical-surface-foreground border-critical-surface-foreground/30',
} as const;

type ProximosPassosSugeridosProps = {
  passos: ProximoPasso[];
  tudoConfigurado: boolean;
};

export function ProximosPassosSugeridos({ passos, tudoConfigurado }: ProximosPassosSugeridosProps) {
  const navigate = useNavigate();

  if (tudoConfigurado) {
    return (
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Próximos passos sugeridos</h2>
        <Alert className={cn('border', badgeSemantico.positive)}>
          <CheckCircle2 className="h-4 w-4" />
          <AlertDescription className="space-y-1">
            <p className="font-medium">Produtos configurados com sucesso!</p>
            <p className="text-sm text-muted-foreground">
              Todos os produtos possuem ficha técnica, categoria, preço e custos atualizados.
            </p>
          </AlertDescription>
        </Alert>
      </section>
    );
  }

  const passosAcao = passos.filter((p) => p.ctaRotulo && p.ctaRota);
  const passosPositivos = passos.filter((p) => p.semantico === 'positive' && !p.ctaRotulo);

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Próximos passos sugeridos</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Ações recomendadas para melhorar a saúde do negócio.
        </p>
      </div>
      <div className="space-y-3">
        {passosAcao.map((passo) => (
          <div
            key={passo.id}
            className={cn(
              'rounded-lg border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3',
              badgeSemantico[passo.semantico],
            )}
          >
            <p className="text-sm">{passo.mensagem}</p>
            {passo.ctaRotulo && passo.ctaRota && (
              <Button
                type="button"
                size="sm"
                className="shrink-0"
                onClick={() => navigate(passo.ctaRota!)}
              >
                {passo.ctaRotulo}
              </Button>
            )}
          </div>
        ))}
        {passosPositivos.map((passo) => (
          <Alert key={passo.id} className={cn('border', badgeSemantico.positive)}>
            <AlertDescription className="text-sm">{passo.mensagem}</AlertDescription>
          </Alert>
        ))}
      </div>
    </section>
  );
}
