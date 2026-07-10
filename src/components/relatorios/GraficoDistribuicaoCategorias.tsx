import { Pie, PieChart, Cell, Label } from 'recharts';
import type { EstatisticaCategoria } from '@/lib/relatorios/analiseCatalogo';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart';
import { formatarPorcentagem } from '@/lib/formatters';

const chartConfig = {
  doce: { label: 'Doces', color: 'hsl(24 85% 55%)' },
  salgado: { label: 'Salgados', color: 'hsl(142 42% 42%)' },
  outros: { label: 'Outros', color: 'hsl(220 14% 52%)' },
} as const;

type GraficoDistribuicaoCategoriasProps = {
  categorias: EstatisticaCategoria[];
};

export function GraficoDistribuicaoCategorias({ categorias }: GraficoDistribuicaoCategoriasProps) {
  const comDados = categorias.filter((c) => c.quantidade > 0);
  const total = comDados.reduce((acc, c) => acc + c.quantidade, 0);

  if (total === 0) {
    return (
      <p className="text-sm text-muted-foreground text-center py-8">
        Cadastre produtos com categoria para visualizar a distribuição.
      </p>
    );
  }

  const dados = comDados.map((c) => ({
    chave: c.chave,
    nome: c.rotulo,
    quantidade: c.quantidade,
    percentual: (c.quantidade / total) * 100,
    fill: `var(--color-${c.chave})`,
  }));

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
      <ChartContainer config={chartConfig} className="mx-auto aspect-square max-h-[280px] w-full">
        <PieChart>
          <ChartTooltip
            content={
              <ChartTooltipContent
                formatter={(value, _name, item) => (
                  <span>
                    {item.payload.nome}: {value} produtos (
                    {formatarPorcentagem(item.payload.percentual)})
                  </span>
                )}
              />
            }
          />
          <Pie
            data={dados}
            dataKey="quantidade"
            nameKey="nome"
            innerRadius={60}
            outerRadius={90}
            paddingAngle={2}
            strokeWidth={2}
          >
            {dados.map((item) => (
              <Cell key={item.chave} fill={item.fill} />
            ))}
            <Label
              content={({ viewBox }) => {
                if (!viewBox || !('cx' in viewBox)) return null;
                const { cx, cy } = viewBox;
                return (
                  <text x={cx} y={cy} textAnchor="middle" dominantBaseline="middle">
                    <tspan x={cx} y={(cy ?? 0) - 4} className="fill-foreground text-2xl font-bold">
                      {total}
                    </tspan>
                    <tspan x={cx} y={(cy ?? 0) + 16} className="fill-muted-foreground text-xs">
                      Produtos
                    </tspan>
                  </text>
                );
              }}
            />
          </Pie>
        </PieChart>
      </ChartContainer>

      <ul className="space-y-3">
        {dados.map((item) => (
          <li key={item.chave} className="flex items-start justify-between gap-3 text-sm">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="h-3 w-3 rounded-full shrink-0"
                style={{ backgroundColor: chartConfig[item.chave as keyof typeof chartConfig].color }}
              />
              <span className="font-medium">{item.nome}</span>
            </div>
            <div className="text-right shrink-0 text-muted-foreground">
              <p>
                {item.quantidade} {item.quantidade === 1 ? 'produto' : 'produtos'}
              </p>
              <p className="font-semibold text-foreground">{formatarPorcentagem(item.percentual)}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
