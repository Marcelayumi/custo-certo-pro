import { Fragment, type ReactNode } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useListaProdutosExpansivel } from '@/hooks/useListaProdutosExpansivel';
import {
  PASSO_LISTA_PRODUTOS,
  TEXTO_RECOLHER_LISTA,
  textoMostrarMais,
  type ListaProgressiva,
} from '@/lib/ui/listaProgressiva';
import { cn } from '@/lib/utils';

type ControleListaProdutosExpansivelProps = {
  lista: ListaProgressiva<unknown>;
  onExpandir: () => void;
  onRecolher: () => void;
  incremento?: number;
  className?: string;
};

export function ControleListaProdutosExpansivel({
  lista,
  onExpandir,
  onRecolher,
  incremento = PASSO_LISTA_PRODUTOS,
  className,
}: ControleListaProdutosExpansivelProps) {
  if (!lista.precisaControle) return null;

  return (
    <div className={cn('flex justify-center pt-1', className)}>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={lista.tudoVisivel ? onRecolher : onExpandir}
      >
        {lista.tudoVisivel ? (
          <>
            {TEXTO_RECOLHER_LISTA}
            <ChevronUp size={16} className="ml-2" />
          </>
        ) : (
          <>
            {textoMostrarMais(lista.restante, incremento)}
            <ChevronDown size={16} className="ml-2" />
          </>
        )}
      </Button>
    </div>
  );
}

type ExpandableProductSectionProps<T> = {
  titulo?: ReactNode;
  contador?: number;
  iconeTitulo?: ReactNode;
  itens: T[];
  buscaAtiva?: boolean;
  renderItem: (item: T) => ReactNode;
  quantidadeInicial?: number;
  incremento?: number;
  cabecalho?: ReactNode;
  className?: string;
  gridClassName?: string;
  rodape?: ReactNode;
  getItemKey?: (item: T, index: number) => string | number;
};

export function ExpandableProductSection<T>({
  titulo,
  contador,
  iconeTitulo,
  itens,
  buscaAtiva = false,
  renderItem,
  quantidadeInicial = PASSO_LISTA_PRODUTOS,
  incremento = PASSO_LISTA_PRODUTOS,
  cabecalho,
  className,
  gridClassName = 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4',
  rodape,
  getItemKey,
}: ExpandableProductSectionProps<T>) {
  const { listaProgressiva, expandir, recolher } = useListaProdutosExpansivel(itens, buscaAtiva, {
    quantidadeInicial,
    incremento,
  });

  if (itens.length === 0) return null;

  return (
    <section className={cn('space-y-4', className)}>
      {cabecalho ??
        (titulo != null && (
          <div className="flex items-center gap-2 text-lg font-semibold">
            {iconeTitulo}
            <span>{titulo}</span>
            {contador != null && (
              <Badge variant="outline" className="ml-1 text-xs">
                {contador}
              </Badge>
            )}
          </div>
        ))}

      <div className={gridClassName}>
        {listaProgressiva.itens.map((item, index) => (
          <Fragment key={getItemKey ? getItemKey(item, index) : index}>
            {renderItem(item)}
          </Fragment>
        ))}
      </div>

      <ControleListaProdutosExpansivel
        lista={listaProgressiva}
        onExpandir={expandir}
        onRecolher={recolher}
        incremento={incremento}
      />

      {rodape}
    </section>
  );
}

/** Lista expansível sem cabeçalho — útil dentro de containers customizados. */
export function ExpandableProductList<T>({
  itens,
  buscaAtiva = false,
  renderItem,
  quantidadeInicial = PASSO_LISTA_PRODUTOS,
  incremento = PASSO_LISTA_PRODUTOS,
  className,
  gridClassName = 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4',
  getItemKey,
}: Omit<ExpandableProductSectionProps<T>, 'titulo' | 'contador' | 'iconeTitulo' | 'cabecalho' | 'rodape'>) {
  const { listaProgressiva, expandir, recolher } = useListaProdutosExpansivel(itens, buscaAtiva, {
    quantidadeInicial,
    incremento,
  });

  if (itens.length === 0) return null;

  return (
    <div className={cn('space-y-4', className)}>
      <div className={gridClassName}>
        {listaProgressiva.itens.map((item, index) => (
          <Fragment key={getItemKey ? getItemKey(item, index) : index}>
            {renderItem(item)}
          </Fragment>
        ))}
      </div>
      <ControleListaProdutosExpansivel
        lista={listaProgressiva}
        onExpandir={expandir}
        onRecolher={recolher}
        incremento={incremento}
      />
    </div>
  );
}
