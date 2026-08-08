import { useState } from 'react';
import { CheckCircle2, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type {
  PendenciaAssistenteDashboardId,
  ResumoAssistenteDashboard,
} from '@/lib/dashboard/assistenteDashboard';
import { ROTULO_CTA_RESOLVER } from '@/lib/assistente/assistenteNomenclatura';
import { cn } from '@/lib/utils';

const estilos = {
  positive: 'border-positive-surface-foreground/30 bg-positive-surface/40',
  attention: 'border-attention-surface-foreground/30 bg-attention-surface/40',
} as const;

type AssistenteInteligenteDashboardProps = {
  resumo: ResumoAssistenteDashboard;
  onResolverPendencia: (id: PendenciaAssistenteDashboardId) => void;
};

/**
 * Card compacto do Assistente no Dashboard.
 * Fluxo: Assistente → Modal → selecionar pendência → navegar.
 */
export function AssistenteInteligenteDashboard({
  resumo,
  onResolverPendencia,
}: AssistenteInteligenteDashboardProps) {
  const [modalAberto, setModalAberto] = useState(false);
  const possuiPendencias = resumo.pendencias.length > 0;
  const Icone = resumo.semantico === 'positive' ? CheckCircle2 : Sparkles;

  const handleAcao = (id: PendenciaAssistenteDashboardId) => {
    setModalAberto(false);
    onResolverPendencia(id);
  };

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
                <p className="text-sm leading-relaxed text-foreground">{resumo.mensagemPrincipal}</p>
              </div>

              {possuiPendencias ? (
                <ul className="space-y-1 text-sm text-muted-foreground">
                  {resumo.pendencias.map((item) => (
                    <li key={item.id} className="flex gap-2">
                      <span aria-hidden>•</span>
                      <span>{item.texto}</span>
                    </li>
                  ))}
                </ul>
              ) : null}

              {possuiPendencias ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="bg-background/80"
                  onClick={() => setModalAberto(true)}
                >
                  {ROTULO_CTA_RESOLVER}
                </Button>
              ) : null}
            </div>
          </div>
        </CardContent>
      </Card>

      <Dialog open={modalAberto} onOpenChange={setModalAberto}>
        <DialogContent className="max-w-lg gap-0 overflow-hidden bg-card p-0">
          <DialogHeader className="px-6 pb-4 pt-6">
            <DialogTitle>{resumo.tituloModal}</DialogTitle>
          </DialogHeader>

          <div className="divide-y divide-border border-t">
            {resumo.pendencias.map((pendencia) => (
              <div
                key={pendencia.id}
                className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <p className="text-sm font-medium text-foreground">{pendencia.tituloModal}</p>
                  <p className="text-sm text-muted-foreground">{pendencia.rotuloQuantidade}</p>
                  {pendencia.justificativa ? (
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {pendencia.justificativa}
                    </p>
                  ) : null}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="shrink-0 self-start sm:self-center"
                  onClick={() => handleAcao(pendencia.id)}
                >
                  {pendencia.ctaRotulo}
                </Button>
              </div>
            ))}
          </div>

          <DialogFooter className="border-t px-6 py-4">
            <Button type="button" variant="outline" onClick={() => setModalAberto(false)}>
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
