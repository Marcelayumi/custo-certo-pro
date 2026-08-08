import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { AlertTriangle, CheckCircle2, TrendingDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatarMoeda, formatarPorcentagem } from '@/lib/formatters';
import { formatarTaxaCanal } from '@/lib/canais/canalVendaCalculo';
import {
  avaliarSaudeCanal,
  ROTULO_STATUS_SAUDE_CANAL,
  type DiagnosticoSaudeCanal,
} from '@/lib/canais/saudeCanalPrecificacao';
import { numeroApi, type ProdutoPrecoCanalItemApi } from '@/types/canalVenda';
import { cn } from '@/lib/utils';

const ESTILO_STATUS = {
  atualizado: {
    badge: 'bg-positive-surface text-positive-surface-foreground border-positive-surface-foreground/30',
    alerta: 'border-positive-surface-foreground/25 bg-positive-surface/30',
    icone: CheckCircle2,
  },
  revisao: {
    badge: 'bg-attention-surface text-attention-surface-foreground border-attention-surface-foreground/30',
    alerta: 'border-attention-surface-foreground/30 bg-attention-surface/35',
    icone: AlertTriangle,
  },
  prejuizo: {
    badge: 'bg-critical-surface text-critical-surface-foreground border-critical-surface-foreground/30',
    alerta: 'border-critical-surface-foreground/30 bg-critical-surface/35',
    icone: AlertTriangle,
  },
  'sem-preco': {
    badge: 'bg-muted text-muted-foreground border-border',
    alerta: 'border-border bg-muted/40',
    icone: CheckCircle2,
  },
} as const;

type CardCanalPrecificacaoMonitorProps = {
  item: ProdutoPrecoCanalItemApi;
  precoRecomendadoBase: number;
  custoUnitario: number;
  desabilitado: boolean;
  salvando: boolean;
  onEditar: () => void;
  onAtualizarPreco: (precoSugerido: number) => void;
};

function formatarDiferencaPreco(diferenca: number): string {
  const sinal = diferenca > 0 ? '+' : '';
  return `${sinal}${formatarMoeda(diferenca)}`;
}

function ResumoDiferenca({ diagnostico }: { diagnostico: DiagnosticoSaudeCanal }) {
  if (diagnostico.precoUtilizado == null || diagnostico.diferencaPreco == null) return null;

  const acima = diagnostico.diferencaPreco > 0.009;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-sm">
      <div className="rounded-md bg-muted/40 px-3 py-2">
        <p className="text-xs text-muted-foreground">Preço recomendado do canal</p>
        <p className="font-semibold mt-0.5">{formatarMoeda(diagnostico.precoSugerido)}</p>
      </div>
      <div className="rounded-md border px-3 py-2">
        <p className="text-xs text-muted-foreground">Preço praticado no canal</p>
        <p className="font-semibold mt-0.5">{formatarMoeda(diagnostico.precoUtilizado)}</p>
      </div>
      <div className="rounded-md border px-3 py-2">
        <p className="text-xs text-muted-foreground">Diferença</p>
        <p
          className={cn(
            'font-semibold mt-0.5',
            acima ? 'text-positive-surface-foreground' : 'text-attention-surface-foreground',
          )}
        >
          {formatarDiferencaPreco(diagnostico.diferencaPreco)}
        </p>
        <p className="text-[11px] text-muted-foreground mt-0.5">
          {acima ? 'Preço acima do recomendado' : 'Preço abaixo do recomendado'}
        </p>
      </div>
    </div>
  );
}

function HistoricoMargem({ diagnostico }: { diagnostico: DiagnosticoSaudeCanal }) {
  if (
    !diagnostico.temHistoricoMargem ||
    diagnostico.margemAnterior == null ||
    diagnostico.margemAtual == null ||
    diagnostico.perdaMargemPontos == null
  ) {
    return null;
  }

  const perda = diagnostico.perdaMargemPontos;
  if (Math.abs(perda) < 0.05) return null;

  return (
    <div className="rounded-md border border-border/70 bg-background/70 px-3 py-2 text-sm space-y-1">
      <p className="text-xs font-medium text-muted-foreground">Margem</p>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">{formatarPorcentagem(diagnostico.margemAnterior)}</span>
        <TrendingDown size={14} className="text-attention-surface-foreground" />
        <span className="font-semibold">{formatarPorcentagem(diagnostico.margemAtual)}</span>
      </div>
      <p className="text-xs text-muted-foreground">
        {perda > 0
          ? `Perda: ${perda.toFixed(1).replace('.', ',')} pontos percentuais`
          : `Ganho: ${Math.abs(perda).toFixed(1).replace('.', ',')} pontos percentuais`}
      </p>
    </div>
  );
}

export function CardCanalPrecificacaoMonitor({
  item,
  precoRecomendadoBase,
  custoUnitario,
  desabilitado,
  salvando,
  onEditar,
  onAtualizarPreco,
}: CardCanalPrecificacaoMonitorProps) {
  const taxaPercentual = numeroApi(item.canal.taxaPercentual);
  const taxaFixa = numeroApi(item.canal.taxaFixa);
  const precoUtilizado = item.precoSalvo != null ? numeroApi(item.precoSalvo) : null;
  const precoBaseReferencia =
    item.precoBaseReferencia != null ? numeroApi(item.precoBaseReferencia) : null;

  const diagnostico = avaliarSaudeCanal({
    precoRecomendadoBase,
    precoUtilizado,
    custoUnitario,
    taxaPercentual,
    taxaFixa,
    precoBaseReferencia,
  });

  const estilo = ESTILO_STATUS[diagnostico.status];
  const IconeStatus = estilo.icone;

  return (
    <div className="rounded-lg border p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold">{item.canal.nome}</p>
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium',
                estilo.badge,
              )}
            >
              <IconeStatus size={12} />
              {ROTULO_STATUS_SAUDE_CANAL[diagnostico.status]}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">{formatarTaxaCanal(taxaPercentual, taxaFixa)}</p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={desabilitado}
          onClick={onEditar}
        >
          Editar preço
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
        <div className="rounded-md bg-muted/40 px-3 py-2">
          <p className="text-muted-foreground text-xs">Preço recomendado do canal</p>
          <p className="font-semibold mt-0.5">{formatarMoeda(diagnostico.precoSugerido)}</p>
        </div>
        <div className="rounded-md border px-3 py-2">
          <p className="text-muted-foreground text-xs">Preço praticado no canal</p>
          <p className="font-semibold mt-0.5">
            {diagnostico.precoUtilizado != null ? formatarMoeda(diagnostico.precoUtilizado) : '—'}
          </p>
        </div>
      </div>

      {diagnostico.precoUtilizado != null && <ResumoDiferenca diagnostico={diagnostico} />}

      <HistoricoMargem diagnostico={diagnostico} />

      {diagnostico.status === 'revisao' && (
        <div className={cn('rounded-lg border px-3 py-3 space-y-3', estilo.alerta)}>
          <div className="flex items-start gap-2">
            <AlertTriangle size={16} className="shrink-0 mt-0.5 text-attention-surface-foreground" />
            <div className="space-y-1 text-sm">
              <p className="font-medium text-foreground">Revisão recomendada</p>
              <p className="text-muted-foreground">
                O custo deste produto mudou. O preço recomendado para este canal foi atualizado.
              </p>
              <p className="text-muted-foreground">
                Sua margem será menor caso mantenha o preço praticado atual.
              </p>
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            disabled={desabilitado || salvando}
            onClick={() => onAtualizarPreco(diagnostico.precoSugerido)}
          >
            Atualizar preço
          </Button>
        </div>
      )}

      {diagnostico.status === 'prejuizo' && diagnostico.lucroUnitario != null && (
        <div className={cn('rounded-lg border px-3 py-3 space-y-3', estilo.alerta)}>
          <div className="flex items-start gap-2">
            <AlertTriangle size={16} className="shrink-0 mt-0.5 text-critical-surface-foreground" />
            <div className="space-y-1 text-sm">
              <p className="font-medium text-foreground">Atenção</p>
              <p className="text-muted-foreground">Este preço gera prejuízo neste canal.</p>
              <p className="font-medium text-critical-surface-foreground">
                Prejuízo estimado: {formatarMoeda(Math.abs(diagnostico.lucroUnitario))} por unidade
              </p>
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            variant="destructive"
            disabled={desabilitado || salvando}
            onClick={() => onAtualizarPreco(diagnostico.precoSugerido)}
          >
            Corrigir agora
          </Button>
        </div>
      )}

      {precoUtilizado != null && item.ultimoReajusteEm && (
        <p className="text-[11px] text-muted-foreground">
          Último reajuste:{' '}
          {format(new Date(item.ultimoReajusteEm), 'dd/MM/yyyy', { locale: ptBR })}
        </p>
      )}
    </div>
  );
}
