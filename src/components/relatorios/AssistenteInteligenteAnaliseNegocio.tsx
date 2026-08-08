import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ModalPendenciasAnaliseNegocio } from '@/components/relatorios/ModalPendenciasAnaliseNegocio';
import type { ResumoAssistenteAnaliseNegocio } from '@/lib/relatorios/assistenteAnaliseNegocio';
import { cn } from '@/lib/utils';

const estilos = {
  positive: 'border-positive-surface-foreground/30 bg-positive-surface/40',
  attention: 'border-attention-surface-foreground/30 bg-attention-surface/40',
  critical: 'border-critical-surface-foreground/30 bg-critical-surface/40',
  neutral: 'border-neutral-surface-foreground/30 bg-neutral-surface/40',
} as const;

type AssistenteInteligenteAnaliseNegocioProps = {
  resumo: ResumoAssistenteAnaliseNegocio;
};

export function AssistenteInteligenteAnaliseNegocio({
  resumo,
}: AssistenteInteligenteAnaliseNegocioProps) {
  const navigate = useNavigate();
  const [modalAberto, setModalAberto] = useState(false);
  const Icone = resumo.semantico === 'positive' ? CheckCircle2 : Sparkles;
  const possuiPendencias = resumo.pendencias.length > 0;

  return (
    <>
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

              {possuiPendencias ? (
                <Button
                  type="button"
                  size="sm"
                  className="mt-1"
                  onClick={() => setModalAberto(true)}
                >
                  {resumo.ctaRotulo ?? 'Resolver pendências'}
                </Button>
              ) : resumo.ctaRotulo && resumo.ctaRota ? (
                <Button
                  type="button"
                  size="sm"
                  className="mt-1"
                  onClick={() => navigate(resumo.ctaRota!)}
                >
                  {resumo.ctaRotulo}
                </Button>
              ) : null}
            </div>
          </div>
        </CardContent>
      </Card>

      <ModalPendenciasAnaliseNegocio
        aberto={modalAberto}
        onAbertoChange={setModalAberto}
        resumo={resumo}
        onResolver={(rota) => navigate(rota)}
      />
    </>
  );
}
