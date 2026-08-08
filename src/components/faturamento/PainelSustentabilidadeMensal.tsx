import { Wallet } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { formatarMoeda } from '@/lib/formatters';
import type { SustentabilidadeMensal } from '@/lib/custos/sustentabilidadeMensal';
import { cn } from '@/lib/utils';

const badgePorCobertura = {
  'cobre-custos-e-pro-labore':
    'border-positive-surface-foreground/30 bg-positive-surface/40',
  'cobre-custos-nao-pro-labore':
    'border-attention-surface-foreground/30 bg-attention-surface/40',
  'nao-cobre-custos':
    'border-critical-surface-foreground/30 bg-critical-surface/35',
  'pro-labore-nao-configurado':
    'border-neutral-surface-foreground/30 bg-neutral-surface/40',
  'dados-parciais':
    'border-neutral-surface-foreground/30 bg-neutral-surface/40',
} as const;

type PainelSustentabilidadeMensalProps = {
  analise: SustentabilidadeMensal;
  /** Ex.: "Com base no faturamento do mês" ou "Com base na projeção mensal". */
  baseRotulo: string;
  className?: string;
};

/** Rótulo de exibição do pró-labore no card (sem inventar R$ 0,00 se não configurado). */
export function rotuloProLaboreSustentabilidade(analise: SustentabilidadeMensal): string {
  if (analise.cobertura === 'pro-labore-nao-configurado' || analise.proLabore <= 0) {
    return 'Não configurado';
  }
  return formatarMoeda(analise.proLabore);
}

/**
 * Faixa compacta para Metas & Crescimento: necessidade mensal e resultado após pró-labore.
 * Não mistura visualmente com a lista de custos fixos.
 */
export function PainelSustentabilidadeMensal({
  analise,
  baseRotulo,
  className,
}: PainelSustentabilidadeMensalProps) {
  const mostrarNumeros =
    analise.cobertura !== 'dados-parciais' &&
    (analise.custosDespesas > 0 || analise.necessidadeMensal > 0 || analise.proLabore > 0);

  return (
    <Card className={cn('shadow-sm', badgePorCobertura[analise.cobertura], className)}>
      <CardContent className="px-4 py-3 space-y-3">
        <div className="flex items-start gap-2">
          <Wallet size={16} className="mt-0.5 shrink-0 text-muted-foreground" aria-hidden />
          <div className="min-w-0 space-y-1">
            <p className="text-sm font-semibold text-foreground">
              Sustentabilidade mensal
            </p>
            <p className="text-xs text-muted-foreground leading-relaxed">{baseRotulo}</p>
          </div>
        </div>

        {mostrarNumeros ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
            <div>
              <p className="text-xs text-muted-foreground">Custos/despesas</p>
              <p className="font-semibold tabular-nums">{formatarMoeda(analise.custosDespesas)}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Pró-labore</p>
              <p className="font-semibold tabular-nums">
                {rotuloProLaboreSustentabilidade(analise)}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Necessidade mensal</p>
              <p className="font-semibold tabular-nums">
                {formatarMoeda(analise.necessidadeMensal)}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Custos + pró-labore
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Resultado após pró-labore</p>
              <p className="font-semibold tabular-nums">
                {formatarMoeda(analise.resultadoAposProLabore)}
              </p>
            </div>
          </div>
        ) : null}

        <p className="text-sm leading-relaxed text-foreground">{analise.mensagem}</p>
      </CardContent>
    </Card>
  );
}
