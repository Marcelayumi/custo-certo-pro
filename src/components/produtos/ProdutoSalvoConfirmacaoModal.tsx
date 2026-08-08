import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

type ProdutoSalvoConfirmacaoModalProps = {
  aberto: boolean;
  onAbertoChange: (aberto: boolean) => void;
  onCadastrarOutro: () => void;
  onFechar: () => void;
};

export function ProdutoSalvoConfirmacaoModal({
  aberto,
  onAbertoChange,
  onCadastrarOutro,
  onFechar,
}: ProdutoSalvoConfirmacaoModalProps) {
  return (
    <Dialog open={aberto} onOpenChange={onAbertoChange}>
      <DialogContent className="sm:max-w-md bg-card">
        <DialogHeader>
          <DialogTitle>🎉 Produto cadastrado com sucesso!</DialogTitle>
          <DialogDescription className="text-left pt-1">
            Você pode cadastrar outro produto agora ou continuar depois.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <Button variant="outline" onClick={onFechar} className="w-full sm:w-auto">
            Fechar
          </Button>
          <Button onClick={onCadastrarOutro} className="w-full sm:w-auto">
            Cadastrar outro produto
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
