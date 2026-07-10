import { Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { PASSOS_ORDEM_IDEAL } from '@/lib/dashboard/onboardingDashboard';

type ModalComecePorAquiProps = {
  aberto: boolean;
  onAbertoChange: (aberto: boolean) => void;
};

export function ModalComecePorAqui({ aberto, onAbertoChange }: ModalComecePorAquiProps) {
  return (
    <Dialog open={aberto} onOpenChange={onAbertoChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-attention-surface text-attention-surface-foreground shrink-0">
              <Sparkles size={20} />
            </div>
            <div className="text-left">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-attention-surface-foreground">
                Comece por aqui
              </p>
              <DialogTitle className="text-lg">Ordem ideal para começar no app</DialogTitle>
            </div>
          </div>
          <DialogDescription className="text-left pt-1">
            Siga esta sequência para configurar o CustoCerto com segurança e aproveitar o dashboard completo.
          </DialogDescription>
        </DialogHeader>

        <ol className="space-y-2.5 py-1">
          {PASSOS_ORDEM_IDEAL.map((passo, indice) => (
            <li key={passo} className="flex items-start gap-3">
              <span className="flex items-center justify-center w-7 h-7 shrink-0 rounded-full bg-attention-surface text-attention-surface-foreground text-sm font-semibold">
                {indice + 1}
              </span>
              <span className="text-sm text-foreground/90 pt-1">{passo}</span>
            </li>
          ))}
        </ol>

        <DialogFooter>
          <Button onClick={() => onAbertoChange(false)}>Entendi</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
