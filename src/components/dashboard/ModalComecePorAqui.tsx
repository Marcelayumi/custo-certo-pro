import { ArrowRight, FileSpreadsheet, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { PASSOS_ORDEM_IDEAL } from '@/lib/dashboard/onboardingDashboard';

type ModalComecePorAquiProps = {
  aberto: boolean;
  onAbertoChange: (aberto: boolean) => void;
  onComecarCadastro: () => void;
  onImportarPlanilha: () => void;
};

export function ModalComecePorAqui({
  aberto,
  onAbertoChange,
  onComecarCadastro,
  onImportarPlanilha,
}: ModalComecePorAquiProps) {
  return (
    <Dialog open={aberto} onOpenChange={onAbertoChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-attention-surface text-attention-surface-foreground shrink-0">
              <Sparkles size={20} />
            </div>
            <div className="text-left">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-attention-surface-foreground">
                Comece por aqui
              </p>
              <DialogTitle className="text-lg">Comece do jeito que for mais fácil</DialogTitle>
            </div>
          </div>
          <DialogDescription className="text-left pt-1">
            Você pode importar uma planilha que já utiliza ou configurar o CustoCerto passo a
            passo.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3 py-1 md:grid-cols-2">
          <Card className="border-primary/25 bg-primary/5 shadow-sm">
            <CardContent className="space-y-4 pt-5">
              <div className="space-y-2 text-left">
                <div className="flex items-center gap-2 text-primary">
                  <FileSpreadsheet size={18} />
                  <p className="text-sm font-semibold">Importar minha planilha</p>
                </div>
                <p className="text-sm text-foreground/90 leading-relaxed">
                  Ja controla ingredientes, produtos ou fichas tecnicas em Excel? Envie sua
                  planilha e o CustoCerto vai tentar organizar os dados para voce.
                </p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Voce nao precisa reorganizar sua planilha antes. Quando houver duvidas, o
                  CustoCerto pedira sua confirmacao.
                </p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Depois da importacao, vamos orientar voce a completar informacoes como mao de
                  obra, custos, pro-labore e outras configuracoes necessarias para a precificacao.
                </p>
              </div>
              <Button
                className="w-full"
                onClick={() => {
                  onAbertoChange(false);
                  onImportarPlanilha();
                }}
              >
                Importar planilha
                <ArrowRight size={16} className="ml-2" />
              </Button>
            </CardContent>
          </Card>

          <Card className="border-border bg-muted/20 shadow-sm">
            <CardContent className="space-y-4 pt-5">
              <div className="space-y-2 text-left">
                <div className="flex items-center gap-2 text-attention-surface-foreground">
                  <Sparkles size={18} />
                  <p className="text-sm font-semibold text-foreground">Cadastrar passo a passo</p>
                </div>
                <p className="text-sm text-foreground/90 leading-relaxed">
                  Prefere comecar do zero? Siga a sequencia recomendada para configurar seu
                  negocio.
                </p>
              </div>

              <ol className="space-y-2">
                {PASSOS_ORDEM_IDEAL.map((passo, indice) => (
                  <li key={passo} className="flex items-start gap-3">
                    <span className="flex items-center justify-center w-6 h-6 shrink-0 rounded-full bg-attention-surface text-attention-surface-foreground text-xs font-semibold">
                      {indice + 1}
                    </span>
                    <span className="text-sm text-foreground/90 pt-0.5">{passo}</span>
                  </li>
                ))}
              </ol>

              <Button
                variant="outline"
                className="w-full"
                onClick={() => {
                  onAbertoChange(false);
                  onComecarCadastro();
                }}
              >
                Comecar cadastro
                <ArrowRight size={16} className="ml-2" />
              </Button>
            </CardContent>
          </Card>
        </div>
      </DialogContent>
    </Dialog>
  );
}
