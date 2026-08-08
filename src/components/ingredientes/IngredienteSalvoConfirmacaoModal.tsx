import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

type IngredienteSalvoConfirmacaoModalProps = {
  aberto: boolean;
  onAbertoChange: (aberto: boolean) => void;
  onCadastrarOutro: () => void;
  onFechar: () => void;
};

export function IngredienteSalvoConfirmacaoModal({
  aberto,
  onAbertoChange,
  onCadastrarOutro,
  onFechar,
}: IngredienteSalvoConfirmacaoModalProps) {
  return (
    <Dialog open={aberto} onOpenChange={onAbertoChange}>
      <DialogContent className="sm:max-w-md bg-card">
        <DialogHeader>
          <DialogTitle>🎉 Ingrediente cadastrado com sucesso!</DialogTitle>
          <DialogDescription className="text-left pt-1">
            Você pode cadastrar outro ingrediente agora ou continuar depois.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <Button variant="outline" onClick={onFechar} className="w-full sm:w-auto">
            Fechar
          </Button>
          <Button onClick={onCadastrarOutro} className="w-full sm:w-auto">
            Cadastrar outro ingrediente
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
