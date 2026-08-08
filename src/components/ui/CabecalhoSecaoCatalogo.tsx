import type { ReactNode } from 'react';
import { CategoryIcon, type CategoriaCatalogo } from '@/components/ui/CategoryIcon';
import { cn } from '@/lib/utils';

type RotuloContador = 'produtos' | 'itens';

type CabecalhoSecaoCatalogoProps = {
  /** Categoria oficial — usa o CategoryIcon padronizado. */
  categoria?: CategoriaCatalogo;
  /** @deprecated Preferir `categoria`. Mantido para compatibilidade. */
  emoji?: string;
  /** Ícone customizado (sem moldura). Preferir `categoria` quando possível. */
  icone?: ReactNode;
  titulo: string;
  contador: number;
  rotuloContador?: RotuloContador;
  /** Aviso discreto abaixo do título (ex.: categoria Outros). */
  aviso?: ReactNode;
  className?: string;
};

function textoContador(contador: number, rotulo: RotuloContador): string {
  if (contador === 1) {
    return rotulo === 'itens' ? '1 item' : '1 produto';
  }
  return `${contador} ${rotulo}`;
}

export function CabecalhoSecaoCatalogo({
  categoria,
  emoji,
  icone,
  titulo,
  contador,
  rotuloContador = 'produtos',
  aviso,
  className,
}: CabecalhoSecaoCatalogoProps) {
  return (
    <header
      className={cn(
        'border-b border-border/60 bg-muted/20 px-5 py-4 sm:px-6',
        className,
      )}
    >
      <div className="flex items-center gap-3.5">
        {categoria ? (
          <CategoryIcon category={categoria} />
        ) : icone ? (
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border/60 bg-muted/50 text-muted-foreground"
            aria-hidden
          >
            {icone}
          </span>
        ) : emoji ? (
          <span
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-muted/50 text-3xl leading-none select-none"
            aria-hidden
          >
            {emoji}
          </span>
        ) : null}
        <h2 className="min-w-0 flex-1 text-lg font-semibold tracking-tight text-foreground">
          {titulo}
        </h2>
        <span className="shrink-0 text-sm font-medium tabular-nums text-muted-foreground">
          {textoContador(contador, rotuloContador)}
        </span>
      </div>
      {aviso ? (
        <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">{aviso}</p>
      ) : null}
    </header>
  );
}
