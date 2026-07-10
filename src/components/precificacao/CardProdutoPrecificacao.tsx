import { Calculator } from 'lucide-react';
import type { ProductHealth } from '@/lib/productHealth';
import type { ProdutoPainelPrecificacao } from '@/lib/precificacao/painelPrecificacao';
import { statusPrecificacaoCard } from '@/lib/precificacao/painelPrecificacao';
import { formatarMoeda, formatarNomeExibicao, formatarPorcentagem } from '@/lib/formatters';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
  selecionado: boolean;
  onSelecionar: (id: string) => void;
  onCriarFicha: (id: string) => void;
};

function labelCategoria(categoria: ProdutoPainelPrecificacao['categoria']): string | null {
  if (categoria === 'doce') return 'Doce';
  if (categoria === 'salgado') return 'Salgado';
  return null;
}

export function CardProdutoPrecificacao({
  produto,
  saude,
  selecionado,
  onSelecionar,
  onCriarFicha,
}: CardProdutoPrecificacaoProps) {
  const status = statusPrecificacaoCard(produto, saude);
  const precoVenda = Number(produto.preco_venda);
  const categoriaLabel = labelCategoria(produto.categoria);
  const semFicha = produto.tipo !== 'revenda' && !produto.temFicha;

  const margemCor =
    saude?.margemClassificacao === 'NEGATIVA'
      ? 'text-critical-surface-foreground'
      : saude?.margemClassificacao === 'APERTADA'
        ? 'text-attention-surface-foreground'
        : 'text-positive-surface-foreground';

  const handleCta = (event: { stopPropagation: () => void }) => {
    event.stopPropagation();
    if (semFicha) {
      onCriarFicha(produto.id);
      return;
    }
    onSelecionar(produto.id);
  };

  return (
    <Card
      className={cn(
        'cursor-pointer transition-all hover:shadow-md animate-fade-in',
        selecionado ? 'ring-2 ring-primary border-primary/40' : 'hover:border-primary/30',
        status.semantico === 'critical' && !selecionado && 'border-critical-surface-foreground/30',
        status.semantico === 'attention' && !selecionado && 'border-attention-surface-foreground/20',
      )}
      onClick={() => onSelecionar(produto.id)}
    >
      <CardContent className="pt-4 pb-3 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0 space-y-2">
            <p className="font-medium truncate">{formatarNomeExibicao(produto.nome)}</p>
            <div className="flex flex-wrap items-center gap-1.5">
              {categoriaLabel && (
                <Badge variant="outline" className={`text-[10px] font-normal ${badgeSemantico.neutral}`}>
                  {categoriaLabel}
                </Badge>
              )}
              <Badge variant="outline" className={`text-[10px] font-normal ${badgeSemantico.neutral}`}>
                {produto.tipo === 'revenda' ? 'Revenda' : 'Produzido'}
              </Badge>
              <Badge variant="outline" className={`text-[10px] font-normal ${badgeSemantico[status.semantico]}`}>
                {status.label}
              </Badge>
            </div>
          </div>
          <Calculator size={18} className="text-muted-foreground shrink-0 mt-0.5" />
        </div>

        <div className="space-y-1.5">
          {precoVenda > 0 ? (
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-xs text-muted-foreground">Preço atual</span>
              <span className="text-sm font-semibold">{formatarMoeda(precoVenda)}</span>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">Preço ainda não definido</p>
          )}
          {precoVenda > 0 && saude && saude.margemClassificacao !== 'INDEFINIDA' && (
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-xs text-muted-foreground">Margem atual</span>
              <span className={cn('text-sm font-semibold', margemCor)}>
                {formatarPorcentagem(saude.margemPercentual)}
              </span>
            </div>
          )}
        </div>

        <div className="pt-1 border-t border-border" onClick={(e) => e.stopPropagation()}>
          <Button
            variant="outline"
            size="sm"
            className="w-full text-xs"
            onClick={handleCta}
          >
            {status.cta}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
