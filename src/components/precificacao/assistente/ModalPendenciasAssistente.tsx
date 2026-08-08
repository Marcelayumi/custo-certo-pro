import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import {
  listarCategoriasPendenciasModal,
  type AcaoAssistenteTipo,
  type ResumoAssistentePrecificacao,
} from '@/lib/precificacao/assistentePrecificacao';

type ModalPendenciasAssistenteProps = {
  aberto: boolean;
  onAbertoChange: (aberto: boolean) => void;
  resumo: ResumoAssistentePrecificacao;
  onAcao: (acao: AcaoAssistenteTipo) => void;
};

function rotuloQuantidade(quantidade: number): string {
  if (quantidade === 1) return '1 produto';
  return `${quantidade} produtos`;
}

export function ModalPendenciasAssistente({
  aberto,
  onAbertoChange,
  resumo,
  onAcao,
}: ModalPendenciasAssistenteProps) {
  const categorias = listarCategoriasPendenciasModal(resumo);

  const handleAcao = (acao: AcaoAssistenteTipo) => {
    onAbertoChange(false);
    onAcao(acao);
  };

  return (
    <Dialog open={aberto} onOpenChange={onAbertoChange}>
      <DialogContent className="max-w-lg gap-0 p-0 overflow-hidden">
        <DialogHeader className="px-6 pt-6 pb-4">
          <DialogTitle>Resolver pendências</DialogTitle>
        </DialogHeader>

        <div className="divide-y divide-border border-t">
          {categorias.map((categoria) => (
            <div
              key={categoria.id}
              className="flex items-center justify-between gap-4 px-6 py-4"
            >
              <div className="min-w-0 space-y-0.5">
                <p className="text-sm font-medium text-foreground">{categoria.titulo}</p>
                <p className="text-sm text-muted-foreground">
                  {rotuloQuantidade(categoria.quantidade)}
                </p>
              </div>

              {categoria.quantidade > 0 && categoria.acao && categoria.botaoRotulo ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="shrink-0"
                  onClick={() => handleAcao(categoria.acao!)}
                >
                  {categoria.botaoRotulo}
                </Button>
              ) : null}
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
