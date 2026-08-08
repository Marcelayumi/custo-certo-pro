import type { IndicadorInteligente } from '@/lib/precificacao/assistentePrecificacao';
import type { FiltroPrecificacao } from '@/lib/precificacao/painelPrecificacao';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

const estilos = {
  positive: 'border-positive-surface-foreground/25 bg-positive-surface/20',
  attention: 'border-attention-surface-foreground/25 bg-attention-surface/20',
  critical: 'border-critical-surface-foreground/25 bg-critical-surface/20',
  neutral: 'border-neutral-surface-foreground/20 bg-neutral-surface/15',
} as const;

type IndicadoresInteligentesProps = {
  indicadores: IndicadorInteligente[];
  onSelecionarProduto?: (produtoId: string) => void;
  onAcionarFiltro?: (filtro: FiltroPrecificacao) => void;
};

export function IndicadoresInteligentes({
  indicadores,
  onSelecionarProduto,
  onAcionarFiltro,
}: IndicadoresInteligentesProps) {
  if (indicadores.length === 0) return null;

  const handleClick = (item: IndicadorInteligente) => {
    if (item.filtroRelacionado && onAcionarFiltro) {
      onAcionarFiltro(item.filtroRelacionado);
      return;
    }
    if (item.produtoId && onSelecionarProduto) {
      onSelecionarProduto(item.produtoId);
    }
  };

  const clicavel = (item: IndicadorInteligente) =>
    Boolean(item.filtroRelacionado && onAcionarFiltro) ||
    Boolean(item.produtoId && onSelecionarProduto);

  return (
    <section className="space-y-3">
      <h2 className="text-base font-semibold">Indicadores inteligentes</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {indicadores.map((item) => (
          <Card
            key={item.id}
            className={cn(
              'shadow-none transition-all duration-200 hover:shadow-md',
              estilos[item.semantico],
              clicavel(item) && 'cursor-pointer hover:-translate-y-0.5',
            )}
            onClick={() => {
              if (clicavel(item)) handleClick(item);
            }}
          >
            <CardContent className="pt-4 pb-4 space-y-2">
              <p className="text-xs text-muted-foreground">{item.rotulo}</p>
              {item.nomeProduto && (
                <p className="text-base font-semibold truncate">{item.nomeProduto}</p>
              )}
              <p className="text-xl font-bold tabular-nums">{item.valorExibicao}</p>
              <p className="text-xs text-muted-foreground leading-relaxed">{item.mensagem}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}
