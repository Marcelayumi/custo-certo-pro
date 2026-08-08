import { CheckCircle2, Sparkles } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import type { ResumoAssistenteMetas } from '@/lib/faturamento/assistenteMetas';
import { cn } from '@/lib/utils';

const estilos = {
  positive: 'border-positive-surface-foreground/30 bg-positive-surface/40',
  attention: 'border-attention-surface-foreground/30 bg-attention-surface/40',
  critical: 'border-critical-surface-foreground/30 bg-critical-surface/40',
  neutral: 'border-neutral-surface-foreground/30 bg-neutral-surface/40',
} as const;

type AssistenteInteligenteMetasProps = {
  resumo: ResumoAssistenteMetas;
};

export function AssistenteInteligenteMetas({ resumo }: AssistenteInteligenteMetasProps) {
  const Icone = resumo.semantico === 'positive' ? CheckCircle2 : Sparkles;

  return (
    <Card className={cn('shadow-sm', estilos[resumo.semantico])}>
      <CardContent className="px-5 py-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border bg-background/80">
            <Icone
              size={20}
              className={cn(
                resumo.semantico === 'positive'
                  ? 'text-positive-surface-foreground'
                  : 'text-primary',
              )}
              aria-hidden
            />
          </div>

          <div className="min-w-0 flex-1 space-y-3">
            <div className="space-y-1">
              <h2 className="text-base font-semibold tracking-tight text-foreground">
                {resumo.titulo}
              </h2>
              <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">
                {resumo.mensagemPrincipal}
              </p>
            </div>

            {resumo.orientacoes.length > 0 && (
              <ul className="space-y-1.5">
                {resumo.orientacoes.map((item) => (
                  <li
                    key={item.texto}
                    className="text-sm leading-relaxed text-muted-foreground"
                  >
                    • {item.texto}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
