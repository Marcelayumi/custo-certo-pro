import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type PopoverOrientacaoGuiaProps = {
  aberto: boolean;
  onFechar: () => void;
  titulo?: string;
  mensagem: string;
  detalhe?: string;
  className?: string;
};

/** Orientação curta e não bloqueante após navegação contextual. */
export function PopoverOrientacaoGuia({
  aberto,
  onFechar,
  titulo,
  mensagem,
  detalhe,
  className,
}: PopoverOrientacaoGuiaProps) {
  if (!aberto) return null;

  return (
    <div
      role="status"
      className={cn(
        'max-w-sm rounded-md border border-attention-surface-foreground/30 bg-popover p-3 text-sm shadow-md space-y-2 animate-in fade-in-0 zoom-in-95',
        className,
      )}
    >
      {titulo ? <p className="font-medium text-foreground">{titulo}</p> : null}
      <p className="text-foreground">{mensagem}</p>
      {detalhe ? <p className="text-xs text-muted-foreground">{detalhe}</p> : null}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
        onClick={onFechar}
      >
        Entendi
      </Button>
    </div>
  );
}
