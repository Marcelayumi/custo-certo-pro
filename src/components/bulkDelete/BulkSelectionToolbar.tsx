import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type BulkSelectionToolbarProps = {
  quantidade: number;
  totalVisiveis: number;
  excluindo?: boolean;
  onSelecionarTodosVisiveis: () => void;
  onLimparSelecao: () => void;
  onExcluir: () => void;
  onCancelar: () => void;
  rotuloItens?: string;
  className?: string;
};

/** Barra de ações do modo seleção em lote (Produtos, Fichas, Ingredientes). */
export function BulkSelectionToolbar({
  quantidade,
  totalVisiveis,
  excluindo,
  onSelecionarTodosVisiveis,
  onLimparSelecao,
  onExcluir,
  onCancelar,
  rotuloItens = 'itens',
  className,
}: BulkSelectionToolbarProps) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-2 rounded-lg border bg-muted/30 px-3 py-2 text-sm',
        className,
      )}
    >
      <span className="text-muted-foreground mr-1">
        <strong className="text-foreground">{quantidade}</strong> {rotuloItens} selecionado
        {quantidade === 1 ? '' : 's'}
        {totalVisiveis > 0 ? (
          <span className="text-muted-foreground/80"> · {totalVisiveis} visível{totalVisiveis === 1 ? '' : 'eis'}</span>
        ) : null}
      </span>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={excluindo || totalVisiveis === 0}
        onClick={onSelecionarTodosVisiveis}
      >
        Selecionar todos visíveis
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={excluindo || quantidade === 0}
        onClick={onLimparSelecao}
      >
        Limpar seleção
      </Button>
      <Button
        type="button"
        size="sm"
        variant="destructive"
        disabled={excluindo || quantidade === 0}
        onClick={onExcluir}
      >
        {excluindo ? `Excluindo ${quantidade}…` : 'Excluir selecionados'}
      </Button>
      <Button type="button" size="sm" variant="ghost" disabled={excluindo} onClick={onCancelar}>
        Cancelar seleção
      </Button>
    </div>
  );
}
