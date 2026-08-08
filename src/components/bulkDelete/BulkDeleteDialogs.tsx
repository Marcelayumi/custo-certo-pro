import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import type { BulkDeleteItemResult } from '@/lib/bulkDelete/tipos';

type BulkDeleteConfirmDialogProps = {
  aberto: boolean;
  onAbertoChange: (aberto: boolean) => void;
  titulo: string;
  descricao: React.ReactNode;
  rotuloConfirmar: string;
  excluindo?: boolean;
  /** Quando true, só permite fechar — não há itens liberados para excluir. */
  apenasAvisar?: boolean;
  onConfirmar: () => void;
};

export function BulkDeleteConfirmDialog({
  aberto,
  onAbertoChange,
  titulo,
  descricao,
  rotuloConfirmar,
  excluindo,
  apenasAvisar,
  onConfirmar,
}: BulkDeleteConfirmDialogProps) {
  return (
    <AlertDialog open={aberto} onOpenChange={onAbertoChange}>
      <AlertDialogContent className="bg-card">
        <AlertDialogHeader>
          <AlertDialogTitle>{titulo}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="text-sm text-muted-foreground space-y-2">{descricao}</div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={excluindo}>
            {apenasAvisar ? 'Fechar' : 'Cancelar'}
          </AlertDialogCancel>
          {!apenasAvisar ? (
            <AlertDialogAction
              disabled={excluindo}
              onClick={(e) => {
                e.preventDefault();
                onConfirmar();
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {excluindo ? 'Excluindo...' : rotuloConfirmar}
            </AlertDialogAction>
          ) : null}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

type BulkDeleteResultDialogProps = {
  aberto: boolean;
  onFechar: () => void;
  excluidos: number;
  falhas: BulkDeleteItemResult[];
};

export function BulkDeleteResultDialog({
  aberto,
  onFechar,
  excluidos,
  falhas,
}: BulkDeleteResultDialogProps) {
  return (
    <AlertDialog open={aberto} onOpenChange={(o) => !o && onFechar()}>
      <AlertDialogContent className="bg-card max-h-[85vh] overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle>Exclusão concluída</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3 text-sm text-muted-foreground">
              <p>
                <strong className="text-foreground">{excluidos}</strong> ite
                {excluidos === 1 ? 'm excluído' : 'ns excluídos'}
              </p>
              {falhas.length > 0 ? (
                <div className="space-y-2">
                  <p>
                    <strong className="text-foreground">{falhas.length}</strong> ite
                    {falhas.length === 1 ? 'm' : 'ns'} não{' '}
                    {falhas.length === 1 ? 'pôde' : 'puderam'} ser excluído
                    {falhas.length === 1 ? '' : 's'}:
                  </p>
                  <ul className="max-h-48 overflow-y-auto space-y-1.5 rounded-md border bg-muted/20 p-2 text-xs">
                    {falhas.map((f) => (
                      <li key={f.id}>
                        <span className="font-medium text-foreground">{f.nome}</span>
                        <span className="text-muted-foreground">
                          {' '}
                          — {f.mensagemErro ?? 'Não foi possível excluir.'}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogAction onClick={onFechar}>Entendi</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

