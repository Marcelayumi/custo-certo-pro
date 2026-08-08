import { useState, useEffect, type ReactNode } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { ExpandableProductList } from '@/components/ui/ExpandableProductSection';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { PASSO_LISTA_PRODUTOS } from '@/lib/ui/listaProgressiva';
import type { GrupoCategoriaPrecificacao } from '@/lib/precificacao/painelPrecificacao';
import { idElementoSecaoCategoriaPrecificacao, SCROLL_MARGIN_PRECIFICACAO } from '@/lib/precificacao/painelPrecificacao';
import { cn } from '@/lib/utils';

type SecaoCategoriaPrecificacaoProps<T> = {
  chave: GrupoCategoriaPrecificacao;
  cabecalho: ReactNode;
  itens: T[];
  buscaAtiva?: boolean;
  abertaPorNavegacao?: boolean;
  sinalAberturaNavegacao?: number;
  revelarItemIds?: string[];
  renderItem: (item: T) => ReactNode;
  getItemKey: (item: T) => string;
};

export function SecaoCategoriaPrecificacao<T>({
  chave,
  cabecalho,
  itens,
  buscaAtiva = false,
  abertaPorNavegacao = false,
  sinalAberturaNavegacao,
  revelarItemIds,
  renderItem,
  getItemKey,
}: SecaoCategoriaPrecificacaoProps<T>) {
  const [aberta, setAberta] = useState(false);

  useEffect(() => {
    if (sinalAberturaNavegacao != null && abertaPorNavegacao) setAberta(true);
  }, [sinalAberturaNavegacao, abertaPorNavegacao]);

  useEffect(() => {
    if (buscaAtiva) setAberta(true);
  }, [buscaAtiva]);

  if (itens.length === 0) return null;

  return (
    <Collapsible open={aberta} onOpenChange={setAberta}>
      <section
        id={idElementoSecaoCategoriaPrecificacao(chave)}
        className={cn(
          SCROLL_MARGIN_PRECIFICACAO,
          'overflow-hidden rounded-lg border bg-card text-card-foreground shadow-sm',
        )}
      >
        <CollapsibleTrigger asChild>
          <button
            type="button"
            className="flex w-full items-stretch text-left transition-colors duration-200 hover:bg-muted/20"
          >
            <div className="flex flex-1 min-w-0 items-center">
              {cabecalho}
            </div>
            <div className="flex shrink-0 items-center px-4 text-muted-foreground">
              {aberta ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
            </div>
          </button>
        </CollapsibleTrigger>

        <CollapsibleContent className="overflow-hidden transition-all duration-200 ease-in-out">
          <div className="space-y-1 border-t border-border/60 bg-muted/15 px-3 py-3 sm:px-4">
            <ExpandableProductList
              itens={itens}
              buscaAtiva={buscaAtiva}
              renderItem={renderItem}
              getItemKey={getItemKey}
              revelarItemIds={revelarItemIds}
              quantidadeInicial={PASSO_LISTA_PRODUTOS}
              incremento={PASSO_LISTA_PRODUTOS}
              estiloCatalogo
              gridClassName="flex flex-col gap-1"
            />
          </div>
        </CollapsibleContent>
      </section>
    </Collapsible>
  );
}
