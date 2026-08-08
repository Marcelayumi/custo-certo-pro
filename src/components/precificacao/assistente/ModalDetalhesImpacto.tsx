import {
  formatarRotuloOrigemImpacto,
  formatarVariacaoMargemPontos,
  type DetalhesImpactoModal,
  type ProdutoImpactoDetalhe,
} from '@/lib/precificacao/eventosImpactoPrecificacao';
import { formatarMoeda, formatarPorcentagem } from '@/lib/formatters';
import { Badge } from '@/components/ui/badge';
import { Check } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

type ModalDetalhesImpactoProps = {
  aberto: boolean;
  onAbertoChange: (aberto: boolean) => void;
  detalhes: DetalhesImpactoModal | null;
};

function SetaTransicao() {
  return (
    <p className="text-center text-muted-foreground text-xs py-0.5" aria-hidden>
      ↓
    </p>
  );
}

function BlocoComparacaoImpacto({ produto }: { produto: ProdutoImpactoDetalhe }) {
  const temCusto = produto.temComparacaoCusto;
  const temMargem = produto.temComparacaoMargem;

  if (!temCusto && !temMargem) {
    return (
      <p className="text-xs text-muted-foreground">
        {produto.custoAtual !== null && (
          <>Custo atual: {formatarMoeda(produto.custoAtual)}</>
        )}
        {produto.custoAtual !== null && produto.margemAtual !== null && ' · '}
        {produto.margemAtual !== null && (
          <>Margem atual: {formatarPorcentagem(produto.margemAtual)}</>
        )}
        {produto.custoAtual === null && produto.margemAtual === null && (
          <>Dados insuficientes para comparar o impacto deste produto.</>
        )}
      </p>
    );
  }

  return (
    <div className="space-y-3 text-xs">
      {temCusto && (
        <div className="space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Antes
          </p>
          <div className="rounded-md border bg-muted/25 px-3 py-2 space-y-1">
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Custo</span>
              <span className="font-medium text-foreground">
                {formatarMoeda(produto.custoAnterior ?? 0)}
              </span>
            </div>
            {temMargem && (
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Margem</span>
                <span className="font-medium text-foreground">
                  {formatarPorcentagem(produto.margemAnterior ?? 0)}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {temCusto && <SetaTransicao />}

      {temCusto && (
        <div className="space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Depois
          </p>
          <div className="rounded-md border bg-muted/25 px-3 py-2 space-y-1">
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Custo</span>
              <span className="font-medium text-foreground">
                {formatarMoeda(produto.custoAtual ?? 0)}
              </span>
            </div>
            {temMargem && (
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Margem</span>
                <span className="font-medium text-foreground">
                  {formatarPorcentagem(produto.margemAtual ?? 0)}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {!temCusto && temMargem && (
        <>
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Antes
            </p>
            <div className="rounded-md border bg-muted/25 px-3 py-2">
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Margem</span>
                <span className="font-medium text-foreground">
                  {formatarPorcentagem(produto.margemAnterior ?? 0)}
                </span>
              </div>
            </div>
          </div>
          <SetaTransicao />
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Depois
            </p>
            <div className="rounded-md border bg-muted/25 px-3 py-2">
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Margem</span>
                <span className="font-medium text-foreground">
                  {formatarPorcentagem(produto.margemAtual ?? 0)}
                </span>
              </div>
            </div>
          </div>
        </>
      )}

      {(produto.custoVariacao !== null || produto.margemVariacaoPontos !== null) && (
        <>
          <SetaTransicao />
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Diferença
            </p>
            <div className="rounded-md border border-orange-200/50 bg-orange-50/40 dark:bg-orange-950/20 px-3 py-2 space-y-1">
              {produto.custoVariacao !== null && produto.custoVariacao !== 0 && (
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Custo</span>
                  <span
                    className={
                      produto.custoVariacao > 0
                        ? 'font-semibold text-orange-700 dark:text-orange-400'
                        : 'font-semibold text-positive-surface-foreground'
                    }
                  >
                    {produto.custoVariacao > 0 ? '+' : ''}
                    {formatarMoeda(produto.custoVariacao)}
                  </span>
                </div>
              )}
              {formatarVariacaoMargemPontos(produto.margemVariacaoPontos) && (
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Margem</span>
                  <span className="font-semibold text-foreground">
                    {formatarVariacaoMargemPontos(produto.margemVariacaoPontos)}
                  </span>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export function ModalDetalhesImpacto({
  aberto,
  onAbertoChange,
  detalhes,
}: ModalDetalhesImpactoProps) {
  if (!detalhes) return null;

  const rotuloOrigem = formatarRotuloOrigemImpacto(detalhes.tipo);

  return (
    <Dialog open={aberto} onOpenChange={onAbertoChange}>
      <DialogContent className="sm:max-w-lg bg-card max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Histórico do impacto</DialogTitle>
          <DialogDescription>
            Registro da alteração e dos produtos impactados.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 text-sm">
          <div className="rounded-lg border bg-muted/30 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-muted-foreground">{rotuloOrigem}</p>
              {detalhes.status === 'resolvido' && (
                <Badge variant="secondary">Resolvido</Badge>
              )}
            </div>
            <p className="font-semibold">{detalhes.origemRotulo}</p>

            {(detalhes.valorAnterior || detalhes.valorNovo) && (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                {detalhes.valorAnterior && (
                  <span className="font-medium">{detalhes.valorAnterior}</span>
                )}
                {detalhes.valorAnterior && detalhes.valorNovo && (
                  <span className="text-muted-foreground" aria-hidden>
                    →
                  </span>
                )}
                {detalhes.valorNovo && <span className="font-medium">{detalhes.valorNovo}</span>}
                {detalhes.percentualAlteracao && (
                  <span className="text-xs text-muted-foreground">
                    ({detalhes.percentualAlteracao})
                  </span>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs text-muted-foreground">
              <div>
                <p>Data da alteração</p>
                <p className="text-foreground font-medium mt-0.5">{detalhes.dataAlteracao}</p>
              </div>
              {detalhes.dataResolucao && (
                <div>
                  <p>Resolvido em</p>
                  <p className="text-foreground font-medium mt-0.5">{detalhes.dataResolucao}</p>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-semibold">Produtos impactados</p>
            <div className="space-y-3 max-h-[min(50vh,360px)] overflow-y-auto pr-1">
              {detalhes.produtos.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Os produtos impactados serão listados aqui conforme os dados forem recalculados.
                </p>
              ) : (
                detalhes.produtos.map((produto) => (
                  <div
                    key={produto.id}
                    className="rounded-lg border bg-background/80 p-3 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-medium">{produto.nome}</p>
                      {produto.revisado && (
                        <span className="inline-flex items-center gap-1 text-xs text-positive-surface-foreground shrink-0">
                          <Check size={12} aria-hidden />
                          Revisado
                        </span>
                      )}
                    </div>

                    <BlocoComparacaoImpacto produto={produto} />
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
