import { Fragment, useEffect, type ReactNode } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useListaProdutosExpansivel } from '@/hooks/useListaProdutosExpansivel';
import {
  PASSO_LISTA_PRODUTOS,
  PASSO_LISTA_CATALOGO_PRODUTOS,
  TEXTO_RECOLHER_LISTA,
  TEXTO_MOSTRAR_MENOS_PRODUTOS,
  textoMostrarMais,
  textoMostrarMaisProdutos,
  type ListaProgressiva,
} from '@/lib/ui/listaProgressiva';
import { cn } from '@/lib/utils';

type ControleListaProdutosExpansivelProps = {
  lista: ListaProgressiva<unknown>;
  onExpandir: () => void;
  onRecolher: () => void;
  incremento?: number;
  className?: string;
  estiloCatalogo?: boolean;
};

export function ControleListaProdutosExpansivel({
  lista,
  onExpandir,
  onRecolher,
  incremento = PASSO_LISTA_PRODUTOS,
  className,
  estiloCatalogo = false,
}: ControleListaProdutosExpansivelProps) {
  if (!lista.precisaControle) return null;

  const passo = incremento;

  return (
    <div className={cn('flex justify-center pt-1', className)}>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={lista.tudoVisivel ? onRecolher : onExpandir}
      >
        {lista.tudoVisivel ? (
          estiloCatalogo ? (
            TEXTO_MOSTRAR_MENOS_PRODUTOS
          ) : (
            <>
              {TEXTO_RECOLHER_LISTA}
              <ChevronUp size={16} className="ml-2" />
            </>
          )
        ) : estiloCatalogo ? (
          textoMostrarMaisProdutos(lista.restante, passo)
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
  estiloCatalogo?: boolean;
  /** Para "Selecionar todos visíveis" no modo exclusão em lote. */
  getItemId?: (item: T) => string;
  onItensVisiveisChange?: (ids: string[]) => void;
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
  estiloCatalogo = false,
  getItemId,
  onItensVisiveisChange,
}: ExpandableProductSectionProps<T>) {
  const passoLista = estiloCatalogo ? PASSO_LISTA_CATALOGO_PRODUTOS : incremento;
  const quantidadeInicialLista = estiloCatalogo ? PASSO_LISTA_CATALOGO_PRODUTOS : quantidadeInicial;

  const { listaProgressiva, expandir, recolher } = useListaProdutosExpansivel(itens, buscaAtiva, {
    quantidadeInicial: quantidadeInicialLista,
    incremento: passoLista,
  });

  useEffect(() => {
    if (!onItensVisiveisChange || !getItemId) return;
    onItensVisiveisChange(listaProgressiva.itens.map(getItemId));
  }, [listaProgressiva.itens, getItemId, onItensVisiveisChange]);

  if (itens.length === 0) return null;

  const conteudoLista = (
    <>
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
        incremento={passoLista}
        estiloCatalogo={estiloCatalogo}
      />

      {rodape}
    </>
  );

  if (cabecalho) {
    return (
      <section
        className={cn(
          'overflow-hidden rounded-lg border bg-card text-card-foreground shadow-sm',
          className,
        )}
      >
        {cabecalho}
        <div className="space-y-4 bg-muted/15 px-4 py-5 sm:px-5">{conteudoLista}</div>
      </section>
    );
  }

  return (
    <section className={cn('space-y-4', className)}>
      {titulo != null && (
        <div className="flex items-center gap-2 text-lg font-semibold">
          {iconeTitulo}
          <span>{titulo}</span>
          {contador != null && (
            <Badge variant="outline" className="ml-1 text-xs">
              {contador}
            </Badge>
          )}
        </div>
      )}

      {conteudoLista}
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
  revelarItemIds,
  estiloCatalogo = false,
  getItemId,
  onItensVisiveisChange,
}: Omit<ExpandableProductSectionProps<T>, 'titulo' | 'contador' | 'iconeTitulo' | 'cabecalho' | 'rodape'> & {
  revelarItemIds?: string[];
}) {
  const { listaProgressiva, expandir, recolher } = useListaProdutosExpansivel(itens, buscaAtiva, {
    quantidadeInicial,
    incremento,
    revelarItemIds,
    getItemKey: getItemKey ? (item) => String(getItemKey(item, 0)) : undefined,
  });

  useEffect(() => {
    if (!onItensVisiveisChange || !getItemId) return;
    onItensVisiveisChange(listaProgressiva.itens.map(getItemId));
  }, [listaProgressiva.itens, getItemId, onItensVisiveisChange]);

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
        estiloCatalogo={estiloCatalogo}
      />
    </div>
  );
}
