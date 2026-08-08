import { Check, Circle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { ProgressoConfiguracaoNegocio } from '@/lib/onboarding/configuracaoNegocioProgress';
import { cn } from '@/lib/utils';

type CardConfiguracaoNegocioProps = {
  progresso: ProgressoConfiguracaoNegocio;
  onProximaEtapa: () => void;
};

export function CardConfiguracaoNegocio({ progresso, onProximaEtapa }: CardConfiguracaoNegocioProps) {
  if (progresso.completo) return null;

  return (
    <Card className="border-neutral-surface-foreground/20 bg-neutral-surface/20 shadow-sm">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Configuração do negócio</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <ul className="space-y-2.5">
          {progresso.etapas.map((etapa) => (
            <li key={etapa.id} className="flex items-center gap-2.5 text-sm">
              {etapa.concluido ? (
                <Check size={16} className="shrink-0 text-positive-surface-foreground" aria-hidden />
              ) : (
                <Circle size={16} className="shrink-0 text-muted-foreground/60" aria-hidden />
              )}
              <span
                className={cn(
                  etapa.concluido ? 'text-foreground' : 'text-muted-foreground',
                )}
              >
                {etapa.rotulo}
              </span>
            </li>
          ))}
        </ul>

        {progresso.proximaEtapa && (
          <Button type="button" variant="outline" size="sm" onClick={onProximaEtapa}>
            {progresso.proximaEtapa.rotulo}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
