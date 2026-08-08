import { formatarPorcentagem } from '@/lib/formatters';
import type { IndicadoresSaudeNegocio } from '@/lib/relatorios/assistenteAnaliseNegocio';
import { cn } from '@/lib/utils';

const badgeSemantico = {
  positive: 'bg-positive-surface text-positive-surface-foreground border-positive-surface-foreground/30',
  attention: 'bg-attention-surface text-attention-surface-foreground border-attention-surface-foreground/30',
  neutral: 'bg-neutral-surface text-neutral-surface-foreground border-neutral-surface-foreground/30',
  critical: 'bg-critical-surface text-critical-surface-foreground border-critical-surface-foreground/30',
} as const;

type VisaoGeralProdutosProps = {
  indicadores: IndicadoresSaudeNegocio;
};

type CardIndicador = {
  rotulo: string;
  valor: string;
  detalhe?: string;
  semantico: keyof typeof badgeSemantico;
};

function montarCards(ind: IndicadoresSaudeNegocio): CardIndicador[] {
  const cadastroSemantico =
    ind.percentualCadastro >= 90
      ? 'positive'
      : ind.percentualCadastro >= 60
        ? 'attention'
        : 'critical';

  const lucrativosSemantico =
    ind.produtosComMargem === 0
      ? 'neutral'
      : ind.percentualLucrativos >= 80
        ? 'positive'
        : ind.percentualLucrativos >= 50
          ? 'attention'
          : 'critical';

  return [
    {
      rotulo: 'Cadastro completo',
      valor: formatarPorcentagem(ind.percentualCadastro),
      detalhe: 'Ficha, categoria, preço e custos',
      semantico: cadastroSemantico,
    },
    {
      rotulo: 'Produtos lucrativos',
      valor:
        ind.produtosComMargem > 0
          ? `${ind.produtosLucrativos} de ${ind.produtosComMargem}`
          : '—',
      detalhe:
        ind.produtosComMargem > 0
          ? `${formatarPorcentagem(ind.percentualLucrativos)} do catálogo precificado`
          : 'Sem produtos precificados',
      semantico: lucrativosSemantico,
    },
    {
      rotulo: 'Margem negativa',
      valor: String(ind.margemNegativa),
      detalhe:
        ind.margemNegativa > 0
          ? 'Prioridade: corrigir prejuízo'
          : 'Nenhum produto com prejuízo',
      semantico: ind.margemNegativa > 0 ? 'critical' : 'positive',
    },
    {
      rotulo: 'Margem média do catálogo',
      valor:
        ind.margemMediaCatalogo != null
          ? formatarPorcentagem(ind.margemMediaCatalogo)
          : '—',
      detalhe:
        ind.margemMediaCatalogo != null
          ? 'Média dos produtos precificados'
          : 'Precifique produtos para calcular',
      semantico:
        ind.margemMediaCatalogo == null
          ? 'neutral'
          : ind.margemMediaCatalogo >= 15
            ? 'positive'
            : ind.margemMediaCatalogo >= 10
              ? 'attention'
              : 'critical',
    },
    {
      rotulo: 'Produtos precificados',
      valor:
        ind.totalVendaveis > 0
          ? `${ind.precificados} de ${ind.totalVendaveis}`
          : '—',
      detalhe: ind.totalVendaveis > 0 ? 'Com preço de venda definido' : 'Sem produtos vendáveis',
      semantico:
        ind.totalVendaveis === 0
          ? 'neutral'
          : ind.precificados === ind.totalVendaveis
            ? 'positive'
            : 'attention',
    },
    {
      rotulo: 'Produtos com ficha',
      valor:
        ind.totalProduzidos > 0
          ? `${ind.comFichaProduzidos} de ${ind.totalProduzidos}`
          : '—',
      detalhe:
        ind.totalProduzidos > 0
          ? 'Entre produtos produzidos'
          : 'Sem produtos produzidos',
      semantico:
        ind.totalProduzidos === 0
          ? 'neutral'
          : ind.comFichaProduzidos === ind.totalProduzidos
            ? 'positive'
            : 'attention',
    },
  ];
}

/**
 * Painel executivo da saúde do catálogo — sem listas de pendências.
 */
export function VisaoGeralProdutos({ indicadores }: VisaoGeralProdutosProps) {
  const cards = montarCards(indicadores);

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Saúde do negócio</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Indicadores gerenciais do seu portfólio com base nos dados já cadastrados.
        </p>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {cards.map((card) => (
          <div
            key={card.rotulo}
            className={cn('rounded-lg border p-4', badgeSemantico[card.semantico])}
          >
            <p className="text-xs text-muted-foreground">{card.rotulo}</p>
            <p className="text-2xl font-bold mt-1 tabular-nums">{card.valor}</p>
            {card.detalhe && (
              <p className="text-xs text-muted-foreground mt-1.5 leading-snug">{card.detalhe}</p>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
