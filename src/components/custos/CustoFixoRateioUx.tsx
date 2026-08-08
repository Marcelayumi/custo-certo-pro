import { Info, ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import { formatarMoeda } from '@/lib/formatters';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

const badgeSemantico = {
  attention: 'bg-attention-surface text-attention-surface-foreground border-attention-surface-foreground/30',
  neutral: 'bg-neutral-surface text-neutral-surface-foreground border-neutral-surface-foreground/30',
} as const;

/** Volume baixo quando o custo fixo/unidade fica desproporcionalmente alto. */
export const CUSTO_FIXO_POR_UNIDADE_ALERTA = 10;

export function TooltipVolumeUnidadesComerciais() {
  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            className="inline-flex text-muted-foreground hover:text-foreground"
            aria-label="Ajuda sobre unidades comerciais"
          >
            <Info size={15} />
          </button>
        </TooltipTrigger>
        <TooltipContent side="top" className="max-w-xs text-xs">
          Utilize sempre as unidades que você vende para o cliente final e não a quantidade de receitas
          produzidas.
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export function PopoverInfoParcelaCustoFixo({
  totalCustosFixos,
  volumeMensal,
  custoFixoPorUnidade,
}: {
  totalCustosFixos: number;
  volumeMensal: number;
  custoFixoPorUnidade: number;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="inline-flex text-muted-foreground hover:text-foreground ml-1"
          aria-label="Como funciona o custo fixo por unidade"
        >
          <Info size={14} />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-80 text-sm space-y-3" align="start">
        <p>
          O custo fixo é dividido entre todas as unidades vendidas no mês. Quanto maior o volume vendido,
          menor será o custo fixo atribuído a cada unidade.
        </p>
        <div className="rounded-md border bg-muted/30 p-3 text-xs space-y-1">
          <p className="font-medium text-muted-foreground">Exemplo</p>
          <p>Custos fixos: {formatarMoeda(totalCustosFixos > 0 ? totalCustosFixos : 2000)}</p>
          <p>Volume mensal: {(volumeMensal > 0 ? volumeMensal : 2000).toLocaleString('pt-BR')} unidades</p>
          <p className="font-semibold pt-1">
            Custo fixo por unidade:{' '}
            {formatarMoeda(
              custoFixoPorUnidade > 0
                ? custoFixoPorUnidade
                : (totalCustosFixos > 0 ? totalCustosFixos : 2000) /
                    (volumeMensal > 0 ? volumeMensal : 2000),
            )}
          </p>
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function FormulaCustoFixoPorUnidade({
  totalCustosFixos,
  volumeMensal,
  custoFixoPorUnidade,
}: {
  totalCustosFixos: number;
  volumeMensal: number;
  custoFixoPorUnidade: number;
}) {
  if (volumeMensal <= 0) return null;

  return (
    <div className={`rounded-lg border p-3 text-xs ${badgeSemantico.neutral}`}>
      <p className="text-muted-foreground mb-2 font-medium">Cálculo</p>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
        <span>Custos fixos</span>
        <span className="text-muted-foreground">÷</span>
        <span>Volume médio mensal</span>
        <span className="text-muted-foreground">=</span>
        <span>Custo fixo por unidade</span>
      </div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-2 text-foreground">
        <span>{formatarMoeda(totalCustosFixos)}</span>
        <span className="text-muted-foreground">÷</span>
        <span>{volumeMensal.toLocaleString('pt-BR')} unidades</span>
        <span className="text-muted-foreground">=</span>
        <span className="font-semibold">{formatarMoeda(custoFixoPorUnidade)}/unidade</span>
      </div>
    </div>
  );
}

export function AvisoVolumeMensalBaixo({
  volumeMensal,
  custoFixoPorUnidade,
}: {
  volumeMensal: number;
  custoFixoPorUnidade: number;
}) {
  if (custoFixoPorUnidade < CUSTO_FIXO_POR_UNIDADE_ALERTA) return null;

  return (
    <Alert className={`${badgeSemantico.attention} border`}>
      <Info className="h-4 w-4" />
      <AlertDescription className="text-xs space-y-1">
        <p>
          O volume informado gera um custo fixo de <strong>{formatarMoeda(custoFixoPorUnidade)}</strong> por
          unidade.
        </p>
        <p>
          Verifique se você informou o total de unidades vendidas (brigadeiros, fatias, salgados etc.) e não
          apenas a quantidade de receitas produzidas.
        </p>
      </AlertDescription>
    </Alert>
  );
}

export function InsightCustoFixoElevado({
  custoFixoPorUnidade,
  custoTotalReferencia,
  incluirCustoFixo,
}: {
  custoFixoPorUnidade: number;
  custoTotalReferencia: number;
  incluirCustoFixo: boolean;
}) {
  if (!incluirCustoFixo || custoTotalReferencia <= 0) return null;

  const proporcao = custoFixoPorUnidade / (custoTotalReferencia + custoFixoPorUnidade);
  if (proporcao <= 0.3) return null;

  return (
    <Alert className={`${badgeSemantico.attention} border`}>
      <Info className="h-4 w-4" />
      <AlertDescription className="text-sm space-y-2">
        <p>
          Seu custo fixo por unidade está elevado. Isso normalmente acontece quando o volume mensal informado
          é baixo ou quando o negócio possui custos fixos altos.
        </p>
        <p className="text-xs text-muted-foreground">
          Aumentar o volume vendido reduz automaticamente o custo fixo por unidade.
        </p>
      </AlertDescription>
    </Alert>
  );
}

export function ComoCustosFixosDistribuidosCollapsible({
  totalCustosFixos,
  volumeMensal,
  custoFixoPorUnidade,
}: {
  totalCustosFixos: number;
  volumeMensal: number;
  custoFixoPorUnidade: number;
}) {
  const [aberto, setAberto] = useState(false);

  return (
    <Collapsible open={aberto} onOpenChange={setAberto}>
      <CollapsibleTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-auto px-0 py-1 text-sm text-muted-foreground hover:text-foreground justify-start font-normal"
        >
          {aberto
            ? '▲ Como os custos fixos são distribuídos?'
            : '▼ Como os custos fixos são distribuídos?'}
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className={`mt-2 rounded-lg border p-4 text-sm space-y-4 ${badgeSemantico.neutral}`}>
          <p className="text-muted-foreground leading-relaxed">
            Os custos fixos do seu negócio (aluguel, energia, internet etc.) são distribuídos entre a
            quantidade média de produtos vendidos por mês.
          </p>

          {volumeMensal > 0 ? (
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Exemplo:</p>
              <div className="rounded-md border bg-muted/30 p-3 space-y-3 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground">Custos fixos mensais:</p>
                  <p className="font-semibold">{formatarMoeda(totalCustosFixos)}</p>
                </div>
                <p className="text-muted-foreground text-center">÷</p>
                <div>
                  <p className="text-xs text-muted-foreground">Produção média mensal:</p>
                  <p className="font-semibold">{volumeMensal.toLocaleString('pt-BR')} unidades</p>
                </div>
                <p className="text-muted-foreground text-center">=</p>
                <div>
                  <p className="font-semibold">{formatarMoeda(custoFixoPorUnidade)} por unidade</p>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground leading-relaxed">
              Configure o volume mensal estimado nas configurações do negócio para calcular a parcela por
              unidade.
            </p>
          )}

          <p className="text-xs text-muted-foreground leading-relaxed">
            Esse valor é utilizado apenas quando a opção &quot;Incluir custos fixos no cálculo&quot; estiver
            ativada.
          </p>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

export function AjudaRateioCustosFixosCollapsible() {
  const [aberto, setAberto] = useState(false);

  return (
    <Collapsible open={aberto} onOpenChange={setAberto}>
      <CollapsibleTrigger asChild>
        <Button variant="ghost" size="sm" className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground">
          {aberto ? <ChevronUp size={14} className="mr-1" /> : <ChevronDown size={14} className="mr-1" />}
          Como funciona o rateio dos custos fixos?
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className={`mt-2 rounded-lg border p-3 text-xs text-muted-foreground ${badgeSemantico.neutral}`}>
          <p>
            O aluguel, energia, internet e outros custos fixos não pertencem a um único produto. Por isso
            eles são divididos entre todas as unidades vendidas durante o mês.
          </p>
          <p className="mt-2">
            Quanto mais unidades você vende, menor é a parcela de custo fixo atribuída a cada uma.
          </p>
          <p className="mt-2">
            Nem todo produto precisa receber uma parcela dos custos fixos. Produtos de baixo valor
            podem não comportar esse rateio individualmente. Mesmo assim, os custos fixos precisam ser
            cobertos pelo resultado geral das vendas do negócio.
          </p>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

export function LinhaComposicaoCusto({
  titulo,
  descricao,
  valor,
  extra,
  infoAction,
}: {
  titulo: string;
  descricao: string;
  valor: string;
  extra?: React.ReactNode;
  infoAction?: React.ReactNode;
}) {
  return (
    <div className="flex justify-between gap-4 py-2 border-b">
      <div className="min-w-0">
        <p className="text-muted-foreground flex items-center gap-0.5">
          {titulo}
          {infoAction}
        </p>
        <p className="text-[11px] text-muted-foreground/90 mt-0.5">{descricao}</p>
      </div>
      <span className="font-medium shrink-0 text-right">
        {valor}
        {extra}
      </span>
    </div>
  );
}
