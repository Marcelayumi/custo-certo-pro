import { useCallback, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Trophy, TrendingDown, BarChart3, Calendar } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { TooltipEvolucaoFaturamento } from '@/components/faturamento/TooltipEvolucaoFaturamento';
import { formatarMoeda } from '@/lib/formatters';
import {
  calcularResumoEvolucao,
  coresEvolucaoFaturamento,
  extrairDetalheDia,
  gerarFraseInsightEvolucao,
  montarEvolucaoFaturamento,
  type DetalheDiaFaturamento,
  type FaturamentoDiaInput,
  type PontoEvolucaoFaturamento,
  type SemanticoEvolucao,
} from '@/lib/faturamento/evolucaoFaturamento';

const badgeSemantico: Record<SemanticoEvolucao, string> = {
  positive: 'bg-positive-surface text-positive-surface-foreground border-positive-surface-foreground/30',
  neutral: 'bg-neutral-surface text-neutral-surface-foreground border-neutral-surface-foreground/30',
  attention: 'bg-attention-surface text-attention-surface-foreground border-attention-surface-foreground/30',
  critical: 'bg-critical-surface text-critical-surface-foreground border-critical-surface-foreground/30',
};

type GraficoEvolucaoFaturamentoProps = {
  faturamentos: FaturamentoDiaInput[];
  mediaDiaria: number;
  /** Callback para painel futuro de detalhes do dia (PIX, cartões, etc.). */
  onDiaSelecionado?: (detalhe: DetalheDiaFaturamento) => void;
};

/**
 * Responde: "Como meu faturamento está evoluindo ao longo do mês?"
 */
export function GraficoEvolucaoFaturamento({
  faturamentos,
  mediaDiaria,
  onDiaSelecionado,
}: GraficoEvolucaoFaturamentoProps) {
  const [, setDiaSelecionado] = useState<string | null>(null);

  const faturamentosPorData = useMemo(
    () => new Map(faturamentos.map((item) => [item.data, item])),
    [faturamentos],
  );

  const pontos = useMemo(
    () => montarEvolucaoFaturamento(faturamentos, mediaDiaria),
    [faturamentos, mediaDiaria],
  );

  const resumo = useMemo(
    () => calcularResumoEvolucao(pontos, mediaDiaria),
    [pontos, mediaDiaria],
  );

  const fraseInsight = useMemo(() => gerarFraseInsightEvolucao(pontos), [pontos]);

  const handleSelecionarDia = useCallback(
    (ponto: PontoEvolucaoFaturamento) => {
      setDiaSelecionado(ponto.dataIso);
      const faturamento = faturamentosPorData.get(ponto.dataIso);
      if (!faturamento) return;
      onDiaSelecionado?.(extrairDetalheDia(faturamento));
    },
    [faturamentosPorData, onDiaSelecionado],
  );

  if (pontos.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Evolução do faturamento</CardTitle>
        <CardDescription>
          Acompanhe como as vendas evoluíram durante o mês.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={pontos} margin={{ top: 16, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
              <XAxis dataKey="rotuloEixo" stroke="hsl(var(--muted-foreground))" fontSize={12} />
              <YAxis
                stroke="hsl(var(--muted-foreground))"
                fontSize={12}
                tickFormatter={(value) => `R$${value}`}
                width={70}
              />
              <Tooltip content={<TooltipEvolucaoFaturamento />} cursor={{ fill: 'hsl(var(--muted) / 0.2)' }} />
              {mediaDiaria > 0 && (
                <ReferenceLine
                  y={mediaDiaria}
                  stroke={coresEvolucaoFaturamento.linhaMedia}
                  strokeWidth={1}
                  strokeDasharray="4 4"
                  label={{
                    value: 'Média diária',
                    position: 'insideTopRight',
                    fontSize: 10,
                    fill: coresEvolucaoFaturamento.linhaMedia,
                  }}
                />
              )}
              <Bar
                dataKey="faturamento"
                radius={[4, 4, 0, 0]}
                maxBarSize={52}
                onClick={(data) => handleSelecionarDia(data as PontoEvolucaoFaturamento)}
              >
                {pontos.map((ponto) => (
                  <Cell key={ponto.dataIso} fill={ponto.corBarra} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {resumo && (
          <div className={`grid grid-cols-2 md:grid-cols-4 gap-3 rounded-lg border p-4 ${badgeSemantico.neutral}`}>
            <div>
              <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                <Trophy size={14} className="shrink-0" />
                Maior faturamento
              </p>
              <p className="text-lg font-bold text-foreground">{formatarMoeda(resumo.maiorValor)}</p>
              <p className="text-xs text-muted-foreground">{resumo.maiorDataCurta}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                <TrendingDown size={14} className="shrink-0" />
                Menor faturamento
              </p>
              <p className="text-lg font-bold text-foreground">{formatarMoeda(resumo.menorValor)}</p>
              <p className="text-xs text-muted-foreground">{resumo.menorDataCurta}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                <BarChart3 size={14} className="shrink-0" />
                Média diária
              </p>
              <p className="text-lg font-bold text-foreground">{formatarMoeda(resumo.mediaDiaria)}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                <Calendar size={14} className="shrink-0" />
                Dias acima da média
              </p>
              <p className="text-lg font-bold text-foreground">
                {resumo.diasAcimaMedia} de {resumo.totalDias} dias
              </p>
            </div>
          </div>
        )}

        {fraseInsight && (
          <Alert className={`${badgeSemantico[fraseInsight.semantico]} border`}>
            <AlertDescription className="text-sm leading-relaxed">{fraseInsight.texto}</AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}
