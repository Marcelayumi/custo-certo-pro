import { cn } from '@/lib/utils';
import type { FiltroAtencaoNegocio } from '@/lib/relatorios/analiseCatalogo';
import type { ResumoCatalogo } from '@/lib/relatorios/analiseCatalogo';

const badgeSemantico = {
  positive: 'bg-positive-surface text-positive-surface-foreground border-positive-surface-foreground/30',
  attention: 'bg-attention-surface text-attention-surface-foreground border-attention-surface-foreground/30',
  neutral: 'bg-neutral-surface text-neutral-surface-foreground border-neutral-surface-foreground/30',
  critical: 'bg-critical-surface text-critical-surface-foreground border-critical-surface-foreground/30',
} as const;

type IndicadorVisaoGeral = {
  rotulo: string;
  chaveResumo: keyof ResumoCatalogo;
  semantico: keyof typeof badgeSemantico;
  filtroAtencao?: FiltroAtencaoNegocio;
  clicavel: boolean;
};

const INDICADORES: IndicadorVisaoGeral[] = [
  { rotulo: 'Produtos cadastrados', chaveResumo: 'cadastrados', semantico: 'neutral', clicavel: false },
  { rotulo: 'Produtos produzidos', chaveResumo: 'produzidos', semantico: 'neutral', clicavel: false },
  { rotulo: 'Produtos de revenda', chaveResumo: 'revenda', semantico: 'neutral', clicavel: false },
  { rotulo: 'Produtos com ficha', chaveResumo: 'comFicha', semantico: 'positive', clicavel: false },
  {
    rotulo: 'Produtos sem ficha',
    chaveResumo: 'semFicha',
    semantico: 'attention',
    filtroAtencao: 'sem-ficha',
    clicavel: true,
  },
  { rotulo: 'Produtos precificados', chaveResumo: 'precificados', semantico: 'positive', clicavel: false },
  {
    rotulo: 'Produtos pendentes',
    chaveResumo: 'pendentes',
    semantico: 'attention',
    filtroAtencao: 'sem-preco',
    clicavel: true,
  },
  { rotulo: 'Margem baixa', chaveResumo: 'margemBaixa', semantico: 'attention', clicavel: false },
  { rotulo: 'Margem negativa', chaveResumo: 'margemNegativa', semantico: 'critical', clicavel: false },
];

type VisaoGeralProdutosProps = {
  resumo: ResumoCatalogo;
  filtroAtencaoAtivo: FiltroAtencaoNegocio | null;
  onSelecionarAtencao: (filtro: FiltroAtencaoNegocio) => void;
};

export function VisaoGeralProdutos({
  resumo,
  filtroAtencaoAtivo,
  onSelecionarAtencao,
}: VisaoGeralProdutosProps) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Visão geral dos produtos</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Indicadores do seu portfólio com base nos dados já cadastrados.
        </p>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {INDICADORES.map((ind) => {
          const valor = resumo[ind.chaveResumo];
          const ativo = ind.filtroAtencao != null && filtroAtencaoAtivo === ind.filtroAtencao;
          const podeClicar = ind.clicavel && ind.filtroAtencao && valor > 0;

          const conteudo = (
            <>
              <p className="text-xs text-muted-foreground">{ind.rotulo}</p>
              <p className="text-2xl font-bold mt-1">{valor}</p>
            </>
          );

          if (!podeClicar) {
            return (
              <div
                key={ind.rotulo}
                className={cn('rounded-lg border p-4', badgeSemantico[ind.semantico])}
              >
                {conteudo}
              </div>
            );
          }

          return (
            <button
              key={ind.rotulo}
              type="button"
              onClick={() => onSelecionarAtencao(ind.filtroAtencao!)}
              aria-pressed={ativo}
              className={cn(
                'rounded-lg border p-4 text-left w-full transition-all duration-200',
                'cursor-pointer hover:shadow-md hover:-translate-y-0.5 active:scale-[0.99]',
                badgeSemantico[ind.semantico],
                ativo && 'ring-2 ring-primary shadow-md -translate-y-0.5',
              )}
            >
              {conteudo}
            </button>
          );
        })}
      </div>
    </section>
  );
}
