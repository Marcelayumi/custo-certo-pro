import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import type { ResumoAssistenteAnaliseNegocio } from '@/lib/relatorios/assistenteAnaliseNegocio';

type ModalPendenciasAnaliseNegocioProps = {
  aberto: boolean;
  onAbertoChange: (aberto: boolean) => void;
  resumo: ResumoAssistenteAnaliseNegocio;
  onResolver: (rota: string) => void;
};

export function ModalPendenciasAnaliseNegocio({
  aberto,
  onAbertoChange,
  resumo,
  onResolver,
}: ModalPendenciasAnaliseNegocioProps) {
  const handleAcao = (rota: string) => {
    onAbertoChange(false);
    onResolver(rota);
  };

  return (
    <Dialog open={aberto} onOpenChange={onAbertoChange}>
      <DialogContent className="max-w-lg gap-0 overflow-hidden bg-card p-0">
        <DialogHeader className="px-6 pb-4 pt-6">
          <DialogTitle>Resolver pendências</DialogTitle>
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
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="shrink-0 self-start sm:self-center"
                onClick={() => handleAcao(pendencia.ctaRota)}
              >
                {pendencia.ctaRotulo}
              </Button>
            </div>
          ))}
        </div>

        <DialogFooter className="border-t px-6 py-4">
          <Button type="button" variant="outline" onClick={() => onAbertoChange(false)}>
            Fechar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
