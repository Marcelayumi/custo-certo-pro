import { Card, CardContent } from '@/components/ui/card';
import { formatarMoeda, formatarPorcentagem } from '@/lib/formatters';
import type { RankingsCatalogo } from '@/lib/relatorios/analiseCatalogo';
import { cn } from '@/lib/utils';

const badgeSemantico = {
  positive: 'bg-positive-surface text-positive-surface-foreground border-positive-surface-foreground/30',
  attention: 'bg-attention-surface text-attention-surface-foreground border-attention-surface-foreground/30',
  neutral: 'bg-neutral-surface text-neutral-surface-foreground border-neutral-surface-foreground/30',
} as const;

type DestaquesCategoriasProps = {
  rankings: RankingsCatalogo;
};

function CardDestaque({
  rotulo,
  valor,
  semantico,
  auxiliar,
}: {
  rotulo: string;
  valor: string;
  semantico: keyof typeof badgeSemantico;
  auxiliar?: string;
}) {
  return (
    <Card className={cn('border', badgeSemantico[semantico])}>
      <CardContent className="pt-4 pb-4">
        <p className="text-xs text-muted-foreground">{rotulo}</p>
        <p className="text-sm font-semibold mt-1">{valor}</p>
        {auxiliar && <p className="text-xs text-muted-foreground mt-2">{auxiliar}</p>}
      </CardContent>
    </Card>
  );
}

export function DestaquesCategorias({ rankings }: DestaquesCategoriasProps) {
  const menorMargemValor = rankings.menorMargemMedia
    ? `${rankings.menorMargemMedia.rotulo} (${formatarPorcentagem(rankings.menorMargemMedia.margemMedia ?? 0)})`
    : rankings.comparacaoMargemValida
      ? '—'
      : 'Aguardando dados suficientes.';

  const menorFaturamentoValor = rankings.menorFaturamento
    ? `${rankings.menorFaturamento.rotulo} (${formatarMoeda(rankings.menorFaturamento.faturamentoCatalogo)})`
    : rankings.comparacaoFaturamentoValida
      ? '—'
      : 'Aguardando dados suficientes.';

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Destaques das categorias</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Comparativos entre categorias com dados válidos.
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <CardDestaque
          rotulo="Categoria com maior margem média"
          valor={
            rankings.maiorMargemMedia
              ? `${rankings.maiorMargemMedia.rotulo} (${formatarPorcentagem(rankings.maiorMargemMedia.margemMedia ?? 0)})`
              : '—'
          }
          semantico="positive"
        />
        <CardDestaque
          rotulo="Categoria com menor margem média"
          valor={menorMargemValor}
          semantico={rankings.menorMargemMedia ? 'attention' : 'neutral'}
          auxiliar={
            !rankings.comparacaoMargemValida
              ? 'Ainda não existem categorias suficientes para comparação.'
              : undefined
          }
        />
        <CardDestaque
          rotulo="Categoria com maior quantidade de produtos"
          valor={
            rankings.maiorQuantidade
              ? `${rankings.maiorQuantidade.rotulo} (${rankings.maiorQuantidade.quantidade})`
              : '—'
          }
          semantico="neutral"
        />
        <CardDestaque
          rotulo="Categoria com maior faturamento"
          valor={
            rankings.maiorFaturamento
              ? `${rankings.maiorFaturamento.rotulo} (${formatarMoeda(rankings.maiorFaturamento.faturamentoCatalogo)})`
              : '—'
          }
          semantico="neutral"
        />
        <CardDestaque
          rotulo="Categoria com menor faturamento"
          valor={menorFaturamentoValor}
          semantico={rankings.menorFaturamento ? 'attention' : 'neutral'}
          auxiliar={
            !rankings.comparacaoFaturamentoValida
              ? 'Ainda não existem categorias suficientes para comparação.'
              : undefined
          }
        />
        <CardDestaque
          rotulo="Categoria que precisa de atenção"
          valor={
            rankings.categoriaAtencao
              ? `${rankings.categoriaAtencao.rotulo} (${formatarPorcentagem(rankings.categoriaAtencao.margemMedia ?? 0)})`
              : '—'
          }
          semantico={rankings.categoriaAtencao ? 'attention' : 'neutral'}
        />
      </div>
    </section>
  );
}
