import { cn } from '@/lib/utils';

type RotuloContador = 'produtos' | 'itens';

type CabecalhoSecaoCatalogoProps = {
  emoji: string;
  titulo: string;
  contador: number;
  rotuloContador?: RotuloContador;
  className?: string;
};

function textoContador(contador: number, rotulo: RotuloContador): string {
  if (contador === 1) {
    return rotulo === 'itens' ? '1 item' : '1 produto';
  }
  return `${contador} ${rotulo}`;
}

export function CabecalhoSecaoCatalogo({
  emoji,
  titulo,
  contador,
  rotuloContador = 'produtos',
  className,
}: CabecalhoSecaoCatalogoProps) {
  return (
    <header
      className={cn(
        'rounded-xl border border-neutral-surface-foreground/20 bg-neutral-surface/30 px-5 py-4',
        className,
      )}
    >
      <div className="flex items-center gap-3 flex-wrap">
        <span className="text-2xl leading-none select-none" aria-hidden>
          {emoji}
        </span>
        <h2 className="text-lg font-bold text-foreground flex-1 min-w-0">{titulo}</h2>
        <span className="text-sm font-medium text-muted-foreground">
          {textoContador(contador, rotuloContador)}
        </span>
      </div>
      <div className="mt-3 border-b border-neutral-surface-foreground/15" />
    </header>
  );
}
