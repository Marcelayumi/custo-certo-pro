import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { ItemAtencaoPrecificacao, AcaoAssistenteTipo } from '@/lib/precificacao/assistentePrecificacao';
import { idElementoGrupoAtencao } from '@/lib/precificacao/painelPrecificacao';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { cn } from '@/lib/utils';

type ProdutosAtencaoPrecificacaoProps = {
  itens: ItemAtencaoPrecificacao[];
  gruposExpandidos: Record<string, boolean>;
  onToggleGrupo: (grupoId: string) => void;
  pulsoGrupoId?: string | null;
  onAcao: (acao: AcaoAssistenteTipo, produtoId?: string) => void;
};

export function ProdutosAtencaoPrecificacao({
  itens,
  gruposExpandidos,
  onToggleGrupo,
  pulsoGrupoId,
  onAcao,
}: ProdutosAtencaoPrecificacaoProps) {
  const [mostrarTodos, setMostrarTodos] = useState<Record<string, boolean>>({});

  if (itens.length === 0) return null;

  return (
    <section className="space-y-3">
      <h2 className="text-base font-semibold">Produtos que precisam de atenção</h2>
      <div className="space-y-2">
        {itens.map((item) => {
          const aberto = gruposExpandidos[item.id] ?? false;
          const emPulso = pulsoGrupoId === item.id;
          const limite = mostrarTodos[item.id] ? item.produtos.length : 3;
          const produtosVisiveis = item.produtos.slice(0, limite);

          return (
            <Collapsible
              key={item.id}
              open={aberto}
              onOpenChange={() => onToggleGrupo(item.id)}
            >
              <div
                id={idElementoGrupoAtencao(item.id)}
                className={cn(
                  'rounded-xl border transition-all duration-500 scroll-mt-24',
                  emPulso
                    ? 'border-primary/50 bg-primary/5 ring-2 ring-primary/30 shadow-sm'
                    : 'border-attention-surface-foreground/20 bg-attention-surface/15',
                )}
              >
                <CollapsibleTrigger asChild>
                  <button
                    type="button"
                    className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-background/40 rounded-xl transition-colors"
                  >
                    {aberto ? (
                      <ChevronDown size={18} className="shrink-0 text-muted-foreground" />
                    ) : (
                      <ChevronRight size={18} className="shrink-0 text-muted-foreground" />
                    )}
                    <span className="flex-1 text-sm font-semibold">{item.titulo}</span>
                    <span className="text-xs font-medium text-muted-foreground tabular-nums shrink-0">
                      ({item.quantidade})
                    </span>
                  </button>
                </CollapsibleTrigger>

                <CollapsibleContent>
                  <div className="px-4 pb-4 space-y-3 border-t border-border/50 pt-3">
                    <p className="text-xs text-muted-foreground">{item.descricao}</p>

                    <ul className="space-y-1.5">
                      {produtosVisiveis.map((produto) => (
                        <li
                          key={produto.id}
                          className="flex items-center justify-between gap-2 rounded-md border bg-background/70 px-3 py-2"
                        >
                          <span className="text-sm truncate">{produto.nome}</span>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs shrink-0"
                            onClick={() => onAcao(item.acao, produto.id)}
                          >
                            {item.botaoRotulo}
                          </Button>
                        </li>
                      ))}
                    </ul>

                    {item.produtos.length > 3 && !mostrarTodos[item.id] && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-xs text-muted-foreground"
                        onClick={() =>
                          setMostrarTodos((prev) => ({ ...prev, [item.id]: true }))
                        }
                      >
                        Ver todos ({item.produtos.length})
                      </Button>
                    )}
                  </div>
                </CollapsibleContent>
              </div>
            </Collapsible>
          );
        })}
      </div>
    </section>
  );
}
