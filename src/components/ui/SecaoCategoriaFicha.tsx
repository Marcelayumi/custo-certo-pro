import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { CategoryIcon, type CategoriaCatalogo } from '@/components/ui/CategoryIcon';
import { ExpandableProductList } from '@/components/ui/ExpandableProductSection';
import { cn } from '@/lib/utils';

export type CategoriaFichaSecao = Exclude<CategoriaCatalogo, 'revenda'>;

const ESTILO_SECAO_CATEGORIA: Record<
  CategoriaFichaSecao,
  {
    titulo: string;
    rotuloContador: string;
  }
> = {
  doce: {
    titulo: 'Produtos Doces',
    rotuloContador: 'cadastrados',
  },
  salgado: {
    titulo: 'Produtos Salgados',
    rotuloContador: 'cadastrados',
  },
  preparo: {
    titulo: 'Bases para Produção',
    rotuloContador: 'itens',
  },
  outros: {
    titulo: 'Outros',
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
  getItemId?: (item: T) => string;
  onItensVisiveisChange?: (ids: string[]) => void;
};

export function SecaoCategoriaFicha<T>({
  categoria,
  quantidade,
  itens,
  buscaAtiva,
  renderItem,
  getItemKey,
  getItemId,
  onItensVisiveisChange,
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
      id={`secao-ficha-${categoria}`}
      className={cn(
        'rounded-lg border overflow-hidden shadow-sm scroll-mt-6',
        'bg-card text-card-foreground',
      )}
    >
      <header className="border-b border-border/60 bg-muted/20 px-5 pt-5 pb-4">
        <div className="flex items-start gap-3.5">
          <CategoryIcon category={categoria} />
          <div className="flex-1 min-w-0 space-y-1">
            <h2 className="text-lg font-semibold tracking-tight text-foreground">{estilo.titulo}</h2>
            <p className="text-sm text-muted-foreground font-medium">{textoContador}</p>
          </div>
          <Badge
            variant="outline"
            className="text-sm font-semibold tabular-nums px-2.5 py-0.5 shrink-0"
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
          getItemId={getItemId}
          onItensVisiveisChange={onItensVisiveisChange}
        />
      </div>
    </section>
  );
}
