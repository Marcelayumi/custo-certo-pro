import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, CircleAlert, CircleX, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Collapsible, CollapsibleContent } from '@/components/ui/collapsible';
import { InputMoeda } from '@/components/ui/InputMoeda';
import { Label } from '@/components/ui/label';
import { useTenantId } from '@/lib/auth/tenantScope';
import { formatarMoeda, formatarPorcentagem } from '@/lib/formatters';
import {
  analisarProLabore,
  simularProLabore,
  type AnaliseProLaboreInput,
  type ClassificacaoProLabore,
} from '@/lib/custos/analiseProLabore';
import { calcularSustentabilidadeMensal } from '@/lib/custos/sustentabilidadeMensal';
import {
  carregarPreferenciaAssistenteProLabore,
  houveMudancaImportanteAssistenteProLabore,
  salvarPreferenciaAssistenteProLabore,
  type SnapshotAssistenteProLabore,
} from '@/lib/custos/preferenciaAssistenteProLabore';
import { cn } from '@/lib/utils';

type AssistenteProLaboreProps = AnaliseProLaboreInput;

const estiloPorClassificacao: Record<
  ClassificacaoProLabore,
  { card: string; badge: string; Icone: typeof Sparkles }
> = {
  sustentavel: {
    card: 'border-positive-surface-foreground/30 bg-positive-surface/40',
    badge:
      'border-positive-surface-foreground/30 bg-positive-surface text-positive-surface-foreground',
    Icone: CheckCircle2,
  },
  atencao: {
    card: 'border-attention-surface-foreground/30 bg-attention-surface/40',
    badge:
      'border-attention-surface-foreground/30 bg-attention-surface text-attention-surface-foreground',
    Icone: CircleAlert,
  },
  'nao-recomendado': {
    card: 'border-critical-surface-foreground/30 bg-critical-surface/35',
    badge:
      'border-critical-surface-foreground/30 bg-critical-surface text-critical-surface-foreground',
    Icone: CircleX,
  },
  'dados-insuficientes': {
    card: 'border-neutral-surface-foreground/30 bg-neutral-surface/40',
    badge:
      'border-neutral-surface-foreground/30 bg-neutral-surface text-neutral-surface-foreground',
    Icone: Sparkles,
  },
};

function posicaoNaRegua(percentual: number): number {
  return Math.min(100, Math.max(0, percentual));
}

function ReguaPesoProLabore({ percentual }: { percentual: number }) {
  const posicao = posicaoNaRegua(percentual);

  return (
    <div className="rounded-lg border bg-background/75 p-3 space-y-3">
      <div className="space-y-0.5">
        <p className="text-xs text-muted-foreground">Peso do Pró-labore</p>
        <p className="text-sm font-semibold tabular-nums text-foreground">
          {formatarPorcentagem(percentual)}
        </p>
      </div>

      <div className="relative pt-1 pb-5">
        <div className="flex h-2.5 overflow-hidden rounded-full">
          <div className="w-[30%] bg-positive-surface-foreground/55" />
          <div className="w-[20%] bg-attention-surface-foreground/55" />
          <div className="flex-1 bg-critical-surface-foreground/50" />
        </div>
        <div
          className="absolute top-0 -translate-x-1/2"
          style={{ left: `${posicao}%` }}
          aria-hidden
        >
          <div className="mx-auto h-4 w-4 rounded-full border-2 border-background bg-foreground shadow-sm" />
        </div>
      </div>

      <ul className="grid gap-1.5 text-[11px] leading-snug text-muted-foreground sm:grid-cols-3">
        <li className="flex items-center gap-1.5">
          <span
            className="h-2 w-2 shrink-0 rounded-full bg-positive-surface-foreground/70"
            aria-hidden
          />
          <span>0–30% Saudável</span>
        </li>
        <li className="flex items-center gap-1.5">
          <span
            className="h-2 w-2 shrink-0 rounded-full bg-attention-surface-foreground/70"
            aria-hidden
          />
          <span>30–50% Atenção</span>
        </li>
        <li className="flex items-center gap-1.5">
          <span
            className="h-2 w-2 shrink-0 rounded-full bg-critical-surface-foreground/65"
            aria-hidden
          />
          <span>acima de 50% Alto impacto</span>
        </li>
      </ul>
    </div>
  );
}

export function AssistenteProLabore(props: AssistenteProLaboreProps) {
  const tenantId = useTenantId();
  const analise = useMemo(() => analisarProLabore(props), [props]);
  const sustentabilidade = useMemo(
    () =>
      calcularSustentabilidadeMensal({
        faturamento: props.faturamento,
        custosFixos: props.custosFixos,
        custosVariaveis: props.custosVariaveis,
        proLabore: props.proLabore,
        custosDisponiveis: props.dadosCarregados && props.custosCompletos,
      }),
    [props],
  );
  const [aberto, setAberto] = useState(false);
  const [valorDesejado, setValorDesejado] = useState(0);
  const [valorSimulado, setValorSimulado] = useState<number | null>(null);
  const preferenciaInicializada = useRef(false);
  const ultimoSnapshot = useRef<SnapshotAssistenteProLabore | null>(null);

  const snapshotAtual = useMemo<SnapshotAssistenteProLabore>(
    () => ({
      proLabore: props.proLabore,
      classificacao: analise.classificacao,
      resultado: analise.resultadoAntesProLabore,
    }),
    [props.proLabore, analise.classificacao, analise.resultadoAntesProLabore],
  );

  useEffect(() => {
    setValorSimulado(null);
  }, [
    props.proLabore,
    props.faturamento,
    props.custosFixos,
    props.custosVariaveis,
    props.dadosCarregados,
    props.custosCompletos,
  ]);

  useEffect(() => {
    if (!props.dadosCarregados || !tenantId) return;

    if (!preferenciaInicializada.current) {
      preferenciaInicializada.current = true;
      const preferencia = carregarPreferenciaAssistenteProLabore(tenantId);
      const mudanca = houveMudancaImportanteAssistenteProLabore(
        preferencia.snapshot,
        snapshotAtual,
      );
      if (mudanca) {
        setAberto(true);
        salvarPreferenciaAssistenteProLabore(tenantId, {
          recolhido: preferencia.recolhido,
          snapshot: snapshotAtual,
        });
      } else {
        setAberto(!preferencia.recolhido);
      }
      ultimoSnapshot.current = snapshotAtual;
      return;
    }

    if (houveMudancaImportanteAssistenteProLabore(ultimoSnapshot.current, snapshotAtual)) {
      setAberto(true);
      const preferencia = carregarPreferenciaAssistenteProLabore(tenantId);
      salvarPreferenciaAssistenteProLabore(tenantId, {
        recolhido: preferencia.recolhido,
        snapshot: snapshotAtual,
      });
    }
    ultimoSnapshot.current = snapshotAtual;
  }, [props.dadosCarregados, tenantId, snapshotAtual]);

  const persistirEstado = (proximoAberto: boolean) => {
    setAberto(proximoAberto);
    if (!tenantId) return;
    const preferencia = carregarPreferenciaAssistenteProLabore(tenantId);
    // Expandir é só desta sessão; recolher grava a preferência para as próximas visitas.
    salvarPreferenciaAssistenteProLabore(tenantId, {
      recolhido: proximoAberto ? preferencia.recolhido : true,
      snapshot: snapshotAtual,
    });
  };

  const simulacao =
    valorSimulado == null ? null : simularProLabore(analise, valorSimulado);
  const estilo = estiloPorClassificacao[analise.classificacao];
  const EstiloIcone = estilo.Icone;
  const estiloSimulacao = simulacao
    ? estiloPorClassificacao[simulacao.classificacao]
    : null;

  return (
    <Card className={cn('shadow-sm', estilo.card)}>
      <CardContent className="px-5 py-3">
        <Collapsible open={aberto} onOpenChange={persistirEstado}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border bg-background/80">
              <Sparkles size={20} className="text-primary" aria-hidden />
            </div>

            <div className="min-w-0 flex-1 space-y-2.5">
              <div className="space-y-1">
                <h3 className="text-base font-semibold tracking-tight text-foreground">
                  Assistente Inteligente
                </h3>
                <p className="text-sm font-medium text-foreground">Análise do Pró-labore</p>
              </div>

              <div className="space-y-2">
                <Badge
                  variant="outline"
                  className={cn('gap-1.5 px-2.5 py-1 text-sm font-semibold', estilo.badge)}
                >
                  <EstiloIcone size={15} aria-hidden />
                  {analise.rotulo}
                </Badge>

                {analise.percentualResultado != null ? (
                  <p className="text-sm leading-relaxed text-foreground">
                    Seu pró-labore representa aproximadamente{' '}
                    {formatarPorcentagem(analise.percentualResultado)} do resultado atual.
                  </p>
                ) : (
                  <p className="text-sm leading-relaxed text-foreground">{analise.mensagem}</p>
                )}

                {analise.percentualResultado != null ? (
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {analise.mensagem}
                  </p>
                ) : null}

                {sustentabilidade.cobertura === 'cobre-custos-nao-pro-labore' ||
                sustentabilidade.cobertura === 'cobre-custos-e-pro-labore' ||
                sustentabilidade.cobertura === 'nao-cobre-custos' ? (
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {sustentabilidade.mensagem}
                  </p>
                ) : null}

                {!aberto && analise.motivoInsuficiencia ? (
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {analise.motivoInsuficiencia}
                  </p>
                ) : null}
              </div>

              <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down">
                <div className="space-y-4 pt-1">
                  {analise.motivoInsuficiencia ? (
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {analise.motivoInsuficiencia}
                    </p>
                  ) : null}

                  <div className="rounded-lg border bg-background/75 p-3">
                    <p className="text-xs text-muted-foreground">Pró-labore informado</p>
                    <p className="mt-1 text-base font-semibold tabular-nums text-foreground">
                      {formatarMoeda(props.proLabore)}
                    </p>
                  </div>

                  {props.dadosCarregados ? (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-lg border bg-background/75 p-3">
                        <p className="text-xs text-muted-foreground">Necessidade mensal</p>
                        <p className="mt-1 text-base font-semibold tabular-nums text-foreground">
                          {formatarMoeda(sustentabilidade.necessidadeMensal)}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          Custos/despesas + pró-labore
                        </p>
                      </div>
                      <div className="rounded-lg border bg-background/75 p-3">
                        <p className="text-xs text-muted-foreground">
                          Resultado após custos e pró-labore
                        </p>
                        <p className="mt-1 text-base font-semibold tabular-nums text-foreground">
                          {formatarMoeda(sustentabilidade.resultadoAposProLabore)}
                        </p>
                      </div>
                    </div>
                  ) : null}

                  {analise.percentualResultado != null ? (
                    <ReguaPesoProLabore percentual={analise.percentualResultado} />
                  ) : null}

                  <div className="rounded-xl border bg-background/75 p-4">
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-foreground">
                        Simule outro Pró-labore
                      </p>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        Veja como uma retirada diferente impactaria o resultado da empresa antes
                        de alterar o cadastro.
                      </p>
                    </div>

                    <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
                      <div className="min-w-0 flex-1">
                        <Label className="input-label">Pró-labore desejado</Label>
                        <InputMoeda
                          value={valorDesejado}
                          onChange={(valor) => {
                            setValorDesejado(valor);
                            setValorSimulado(null);
                          }}
                          disabled={!analise.permiteSimulacao}
                          className="bg-background"
                        />
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={!analise.permiteSimulacao || valorDesejado <= 0}
                        onClick={() => setValorSimulado(valorDesejado)}
                      >
                        Simular
                      </Button>
                    </div>

                    {simulacao && estiloSimulacao ? (
                      <div className="mt-4 space-y-3 border-t pt-4">
                        <Badge
                          variant="outline"
                          className={cn(
                            'gap-1.5 px-2.5 py-1 text-sm font-semibold',
                            estiloSimulacao.badge,
                          )}
                        >
                          {simulacao.rotulo}
                        </Badge>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <p className="text-xs text-muted-foreground">Resultado consumido</p>
                            <p className="mt-1 font-semibold tabular-nums">
                              {formatarPorcentagem(simulacao.percentualResultado ?? 0)}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">
                              Permaneceria no negócio
                            </p>
                            <p className="mt-1 font-semibold tabular-nums">
                              {formatarMoeda(simulacao.valorDisponivelAposRetirada ?? 0)}
                            </p>
                          </div>
                        </div>
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          {simulacao.mensagem}
                        </p>
                      </div>
                    ) : null}
                  </div>
                </div>
              </CollapsibleContent>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 px-0 text-muted-foreground hover:text-foreground"
                onClick={() => persistirEstado(!aberto)}
              >
                {aberto ? (
                  <>
                    <ChevronUp size={14} className="mr-1.5" />
                    Ocultar análise
                  </>
                ) : (
                  <>
                    <ChevronDown size={14} className="mr-1.5" />
                    Ver análise completa
                  </>
                )}
              </Button>
            </div>
          </div>
        </Collapsible>
      </CardContent>
    </Card>
  );
}
