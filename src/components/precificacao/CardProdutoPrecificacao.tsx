import { useEffect, useState, type MouseEvent } from 'react';
import { ChevronDown, ChevronRight, Store } from 'lucide-react';
import type { ProductHealth } from '@/lib/productHealth';
import type { ProdutoPainelPrecificacao } from '@/lib/precificacao/painelPrecificacao';
import {
  idElementoProdutoPrecificacao,
  CLASSES_DESTAQUE_PENDENCIA_SUAVE,
  CLASSES_DESTAQUE_PENDENCIA_SAINDO,
  SCROLL_MARGIN_PRECIFICACAO,
  statusPrecificacaoCard,
} from '@/lib/precificacao/painelPrecificacao';
import { tempoProducaoMinutos } from '@/lib/precificacao/custoUnitarioComercial';
import { formatarMoeda, formatarNomeExibicao, formatarPorcentagem } from '@/lib/formatters';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { cn } from '@/lib/utils';

const badgeSemantico = {
  positive: 'bg-positive-surface text-positive-surface-foreground border-positive-surface-foreground/30',
  attention: 'bg-attention-surface text-attention-surface-foreground border-attention-surface-foreground/30',
  neutral: 'bg-neutral-surface text-neutral-surface-foreground border-neutral-surface-foreground/30',
  critical: 'bg-critical-surface text-critical-surface-foreground border-critical-surface-foreground/30',
} as const;

type CardProdutoPrecificacaoProps = {
  produto: ProdutoPainelPrecificacao;
  saude?: ProductHealth;
  temCanalConfigurado?: boolean;
  selecionado: boolean;
  expandido: boolean;
  onAlternarExpansao: (id: string) => void;
  destaquePendencia?: boolean;
  destaquePendenciaSaindo?: boolean;
  flashSucesso?: boolean;
  onSelecionar: (id: string) => void;
  onCriarFicha: (id: string) => void;
  onAbrirPrecosCanal?: (id: string) => void;
};

export function CardProdutoPrecificacao({
  produto,
  saude,
  temCanalConfigurado = false,
  selecionado,
  expandido,
  onAlternarExpansao,
  destaquePendencia = false,
  destaquePendenciaSaindo = false,
  flashSucesso = false,
  onSelecionar,
  onCriarFicha,
  onAbrirPrecosCanal,
}: CardProdutoPrecificacaoProps) {
  const [flashAtivo, setFlashAtivo] = useState(false);

  useEffect(() => {
    if (!flashSucesso) return;
    setFlashAtivo(true);
    const timer = window.setTimeout(() => setFlashAtivo(false), 420);
    return () => window.clearTimeout(timer);
  }, [flashSucesso, produto.id]);

  const status = statusPrecificacaoCard(produto, {
    temCanalConfigurado,
    semTempoProducao:
      produto.temFicha &&
      produto.tipo !== 'revenda' &&
      produto.tipo !== 'preparo' &&
      tempoProducaoMinutos(produto) <= 0,
  });
  const precoVenda = Number(produto.preco_venda);
  const semFicha = produto.tipo !== 'revenda' && !produto.temFicha;
  const semTempoProducao =
    produto.temFicha &&
    produto.tipo !== 'revenda' &&
    produto.tipo !== 'preparo' &&
    tempoProducaoMinutos(produto) <= 0;
  const nomeExibicao = formatarNomeExibicao(produto.nome);

  const margemCor =
    saude?.margemClassificacao === 'NEGATIVA'
      ? 'text-critical-surface-foreground'
      : saude?.margemClassificacao === 'APERTADA'
        ? 'text-attention-surface-foreground'
        : 'text-positive-surface-foreground';

  const handleCta = () => {
    if (semFicha || semTempoProducao) {
      onCriarFicha(produto.id);
      return;
    }
    onSelecionar(produto.id);
  };

  const handlePrecosCanal = (event: MouseEvent) => {
    event.stopPropagation();
    onAbrirPrecosCanal?.(produto.id);
  };

  return (
    <div id={idElementoProdutoPrecificacao(produto.id)} className={SCROLL_MARGIN_PRECIFICACAO}>
      <Collapsible
        open={expandido}
        onOpenChange={() => onAlternarExpansao(produto.id)}
        className={cn(
          'overflow-hidden rounded-lg border bg-background transition-colors duration-200 ease-in-out',
        expandido ? 'shadow-sm' : 'hover:bg-muted/20',
        selecionado && 'ring-2 ring-primary border-primary/40',
        flashAtivo && 'bg-positive-surface/25',
        destaquePendencia &&
          !selecionado &&
          CLASSES_DESTAQUE_PENDENCIA_SUAVE,
        destaquePendenciaSaindo && CLASSES_DESTAQUE_PENDENCIA_SAINDO,
        status.semantico === 'critical' &&
          !selecionado &&
          !destaquePendencia &&
          !expandido &&
          'border-critical-surface-foreground/30',
        status.semantico === 'attention' &&
          !selecionado &&
          !destaquePendencia &&
          !expandido &&
          'border-attention-surface-foreground/20',
      )}
    >
      <CollapsibleTrigger asChild>
        <button
          type="button"
          className="flex w-full items-center gap-2 px-3 py-2.5 text-left"
          aria-expanded={expandido}
        >
          <span className="shrink-0 text-muted-foreground">
            {expandido ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
          </span>

          <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
            {nomeExibicao}
          </span>

          <span className="shrink-0 text-sm font-semibold tabular-nums text-foreground">
            {precoVenda > 0 ? formatarMoeda(precoVenda) : '—'}
          </span>

          <Badge
            variant="outline"
            className={cn('shrink-0 text-[10px] font-normal', badgeSemantico[status.semantico])}
          >
            {status.label}
          </Badge>
        </button>
      </CollapsibleTrigger>

      <CollapsibleContent className="overflow-hidden transition-all duration-200 ease-in-out">
        <div className="space-y-3 border-t border-border px-3 pb-3 pt-3">
          <div className="space-y-1.5">
            {precoVenda > 0 ? (
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-xs text-muted-foreground">Preço praticado</span>
                <span className="text-base font-bold tabular-nums text-foreground">
                  {formatarMoeda(precoVenda)}
                </span>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">Preço praticado ainda não informado</p>
            )}
            {precoVenda > 0 && saude && saude.margemClassificacao !== 'INDEFINIDA' && (
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-xs text-muted-foreground">Margem praticada</span>
                <span className={cn('text-sm font-semibold', margemCor)}>
                  {formatarPorcentagem(saude.margemPercentual)}
                </span>
              </div>
            )}
          </div>

          <div className="space-y-2 border-t border-border pt-1">
            <Button variant="outline" size="sm" className="w-full text-xs" onClick={handleCta}>
              {status.cta}
            </Button>

            {status.mostrarCtaCanal && onAbrirPrecosCanal && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 w-full text-xs text-muted-foreground hover:text-foreground"
                onClick={handlePrecosCanal}
              >
                <Store size={14} className="mr-1.5 shrink-0" />
                Preços por canal
              </Button>
            )}
          </div>
        </div>
      </CollapsibleContent>
    </Collapsible>
    </div>
  );
}
