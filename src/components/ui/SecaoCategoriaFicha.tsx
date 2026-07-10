import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { ExpandableProductList } from '@/components/ui/ExpandableProductSection';
import { cn } from '@/lib/utils';

export type CategoriaFichaSecao = 'doce' | 'salgado' | 'preparo' | 'outros';

const ESTILO_SECAO_CATEGORIA: Record<
  CategoriaFichaSecao,
  {
    titulo: string;
    emoji: string;
    rotuloContador: string;
  }
> = {
  doce: {
    titulo: 'Produtos Doces',
    emoji: '🍰',
    rotuloContador: 'cadastrados',
  },
  salgado: {
    titulo: 'Produtos Salgados',
    emoji: '🥟',
    rotuloContador: 'cadastrados',
  },
  preparo: {
    titulo: 'Insumos Produzidos',
    emoji: '🧪',
    rotuloContador: 'itens',
  },
  outros: {
    titulo: 'Outros',
    emoji: '📦',
    rotuloContador: 'produtos',
  },
};

type SecaoCategoriaFichaProps<T> = {
  categoria: CategoriaFichaSecao;
  quantidade: number;
  itens: T[];
  buscaAtiva: boolean;
  renderItem: (item: T) => ReactNode;
  getItemKey: (item: T) => string;
};

export function SecaoCategoriaFicha<T>({
  categoria,
  quantidade,
  itens,
  buscaAtiva,
  renderItem,
  getItemKey,
}: SecaoCategoriaFichaProps<T>) {
  const estilo = ESTILO_SECAO_CATEGORIA[categoria];
  const textoContador =
    quantidade === 1
      ? estilo.rotuloContador === 'itens'
        ? '1 item'
        : '1 cadastrado'
      : `${quantidade} ${estilo.rotuloContador}`;

  return (
    <section
      className={cn(
        'rounded-xl border overflow-hidden shadow-sm',
        'border-neutral-surface-foreground/20 bg-background',
      )}
    >
      <header className="border-b border-neutral-surface-foreground/15 bg-neutral-surface/30 px-5 pt-5 pb-4">
        <div className="flex items-start gap-3">
          <span className="text-3xl leading-none select-none" aria-hidden>
            {estilo.emoji}
          </span>
          <div className="flex-1 min-w-0 space-y-1">
            <h2 className="text-xl font-bold tracking-tight text-foreground">{estilo.titulo}</h2>
            <p className="text-sm text-muted-foreground font-medium">{textoContador}</p>
          </div>
          <Badge
            variant="outline"
            className="text-sm font-semibold tabular-nums px-2.5 py-0.5 shrink-0 bg-neutral-surface text-neutral-surface-foreground border-neutral-surface-foreground/25"
          >
            {quantidade}
          </Badge>
        </div>
        <div className="mt-4 border-b border-neutral-surface-foreground/15" />
      </header>

      <div className="px-4 py-5 sm:px-5 bg-muted/15">
        <ExpandableProductList
          itens={itens}
          buscaAtiva={buscaAtiva}
          renderItem={renderItem}
          getItemKey={getItemKey}
        />
      </div>
    </section>
  );
}
