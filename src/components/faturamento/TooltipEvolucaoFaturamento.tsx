import { formatarMoeda } from '@/lib/formatters';
import type { PontoEvolucaoFaturamento } from '@/lib/faturamento/evolucaoFaturamento';

type TooltipPayload = {
  payload: PontoEvolucaoFaturamento;
};

type Props = {
  active?: boolean;
  payload?: TooltipPayload[];
};

export function TooltipEvolucaoFaturamento({ active, payload }: Props) {
  if (!active || !payload?.length) return null;

  const ponto = payload[0].payload;

  return (
    <div className="rounded-lg border bg-card p-3 text-sm shadow-md max-w-[260px]">
      <p className="font-semibold text-foreground mb-3">{ponto.dataCurta}</p>
      <div className="space-y-2">
        <div>
          <p className="text-xs text-muted-foreground">Faturamento</p>
          <p className="font-medium text-foreground">{formatarMoeda(ponto.faturamento)}</p>
        </div>
        <p className="text-xs text-muted-foreground leading-relaxed pt-1 border-t">
          {ponto.textoComparacaoMedia}
        </p>
      </div>
    </div>
  );
}
