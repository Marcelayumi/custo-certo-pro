import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

type ModalRecomendacaoIngredientesProps = {
  aberto: boolean;
  onAbertoChange: (aberto: boolean) => void;
  onCadastrarIngredientes: () => void;
  onContinuarProdutos: () => void;
};

export function ModalRecomendacaoIngredientes({
  aberto,
  onAbertoChange,
  onCadastrarIngredientes,
  onContinuarProdutos,
}: ModalRecomendacaoIngredientesProps) {
  return (
    <Dialog open={aberto} onOpenChange={onAbertoChange}>
      <DialogContent className="sm:max-w-md bg-card">
        <DialogHeader>
          <DialogTitle>💡 Recomendação</DialogTitle>
          <DialogDescription className="text-left pt-1">
            Recomendamos cadastrar primeiro seus ingredientes. Isso facilitará a criação das fichas
            técnicas e o cálculo automático dos custos dos seus produtos.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="flex-col sm:flex-row gap-2">
          <Button variant="outline" onClick={onCadastrarIngredientes} className="w-full sm:w-auto">
            Cadastrar ingredientes
          </Button>
          <Button onClick={onContinuarProdutos} className="w-full sm:w-auto">
            Continuar para Produtos
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
