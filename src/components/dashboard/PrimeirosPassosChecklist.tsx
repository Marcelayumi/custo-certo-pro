import { Check } from 'lucide-react';
import type { PassoOnboarding } from '@/lib/dashboard/onboardingDashboard';

type PrimeirosPassosChecklistProps = {
  passos: PassoOnboarding[];
};

export function PrimeirosPassosChecklist({ passos }: PrimeirosPassosChecklistProps) {
  return (
    <div className="rounded-xl border bg-muted/20 p-4 space-y-3">
      <p className="text-sm font-semibold text-foreground">Primeiros passos</p>
      <ul className="space-y-2">
        {passos.map((passo) => (
          <li key={passo.id} className="flex items-center gap-2.5 text-sm">
            <span
              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border ${
                passo.concluido
                  ? 'border-positive-surface-foreground/40 bg-positive-surface text-positive-surface-foreground'
                  : 'border-muted-foreground/30 text-muted-foreground'
              }`}
            >
              {passo.concluido && <Check size={12} strokeWidth={3} />}
            </span>
            <span className={passo.concluido ? 'text-positive-surface-foreground' : 'text-muted-foreground'}>
              {passo.rotulo}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
