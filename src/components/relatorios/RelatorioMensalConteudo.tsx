import { useState, useMemo, useCallback } from 'react';
import { TrendingUp, Target, BarChart3, Info, Trophy, TrendingDown } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { formatarMoeda, formatarPorcentagem } from '@/lib/formatters';
import { Skeleton } from '@/components/ui/skeleton';
import { MonthSelector } from '@/components/ui/MonthSelector';
import { useFaturamento } from '@/hooks/useFaturamento';
import { useCustosFixos } from '@/hooks/useCustos';
import { useCustosVariaveisMes } from '@/hooks/useCustosVariaveisMes';
import { useRelatorioTodosMeses } from '@/hooks/useRelatorioTodosMeses';
import { useConfiguracoesNegocio } from '@/hooks/useConfiguracoesNegocio';
import { format } from 'date-fns';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { EvolucaoMesAMes } from '@/components/relatorios/EvolucaoMesAMes';
import { ExportarRelatorioMenu } from '@/components/relatorios/ExportarRelatorioMenu';
import {
  calcularDiasDestaque,
  calcularDiferencaMeta,
  calcularPercentualParte,
  classificarPesoCustosFixos,
  montarRelatorioMensal,
  temMovimentacaoNoMes,
} from '@/lib/relatorios/relatorioMensalCalculos';
import {
  classificarPeriodoRelatorio,
  gerarResumoGerencialMensal,
} from '@/lib/relatorios/resumoGerencialMensal';
import { exportarRelatorioPdf } from '@/lib/relatorios/exportarRelatorioPdf';
import { semanticoBarraMeta } from '@/lib/faturamento/assistenteMetas';
import { cn } from '@/lib/utils';

function mesToKey(d: Date) {
  return format(d, 'yyyy-MM');
}

function rotuloDiasRegistrados(dias: number): string {
  if (dias === 0) return '0 dias registrados';
  if (dias === 1) return '1 dia registrado';
  return `${dias} dias registrados`;
}

function CelulaPagamento({ rotulo, valor, total }: { rotulo: string; valor: number; total: number }) {
  const percentual = calcularPercentualParte(valor, total);
  return (
    <div className="p-3 bg-muted/50 rounded-lg">
      <p className="text-xs text-muted-foreground">{rotulo}</p>
      <p className="font-semibold">{formatarMoeda(valor)}</p>
      {total > 0 && valor > 0 && (
        <p className="text-xs text-muted-foreground">{formatarPorcentagem(percentual)}</p>
      )}
    </div>
  );
}

const badgeResumo = {
  positive: 'bg-positive-surface text-positive-surface-foreground border-positive-surface-foreground/30',
  neutral: 'bg-neutral-surface text-neutral-surface-foreground border-neutral-surface-foreground/30',
  attention: 'bg-attention-surface text-attention-surface-foreground border-attention-surface-foreground/30',
  critical: 'bg-critical-surface text-critical-surface-foreground border-critical-surface-foreground/30',
} as const;

const corBarraPorSemantico = {
  positive: 'bg-positive-surface-foreground',
  attention: 'bg-attention-surface-foreground',
  critical: 'bg-critical-surface-foreground',
  neutral: 'bg-neutral-surface-foreground',
} as const;

export function RelatorioMensalConteudo() {
  const [mesReferencia, setMesReferencia] = useState(new Date());

  const {
    faturamentos,
    totalMes,
    diasLancados,
    carregandoMes: carregandoFat,
    mesSincronizado: mesSincronizadoFat,
    totaisPorPagamento,
  } = useFaturamento(mesReferencia);
  const { totalCustosFixos, isLoading: loadingFixos } = useCustosFixos();
  const {
    totalCustosVariaveisMes,
    porPagamento,
    carregandoMes: carregandoVar,
    mesSincronizado: mesSincronizadoVar,
  } = useCustosVariaveisMes(mesReferencia);
  const { relatorioPorMes, isLoading: loadingTodosMeses } = useRelatorioTodosMeses();
  const { metaFaturamentoMensal, negocioNome } = useConfiguracoesNegocio();

  const carregandoMes = carregandoFat || carregandoVar;
  const mesSincronizado = mesSincronizadoFat && mesSincronizadoVar;
  const isLoadingInicial = loadingFixos && !mesSincronizado;

  const relatorio = useMemo(() => {
    if (!mesSincronizado) {
      return montarRelatorioMensal({
        faturamentos: [],
        totalMes: 0,
        diasLancados: 0,
        totalCustosFixos: 0,
        totalCustosVariaveisMes: 0,
      });
    }
    return montarRelatorioMensal({
      faturamentos,
      totalMes,
      diasLancados,
      totalCustosFixos,
      totalCustosVariaveisMes,
      totaisPorPagamento,
    });
  }, [
    faturamentos,
    totalMes,
    diasLancados,
    totalCustosFixos,
    totalCustosVariaveisMes,
    totaisPorPagamento,
    mesSincronizado,
  ]);

  const diasDestaque = useMemo(
    () => (mesSincronizado ? calcularDiasDestaque(faturamentos) : { melhor: null, pior: null }),
    [faturamentos, mesSincronizado],
  );

  const pesoCustosFixos = relatorio.faturamento > 0
    ? (relatorio.custosFixos / relatorio.faturamento) * 100
    : 0;
  const classificacaoPeso = classificarPesoCustosFixos(pesoCustosFixos);

  const diferencaMeta = calcularDiferencaMeta(relatorio.faturamento, metaFaturamentoMensal);
  const statusPeriodo = classificarPeriodoRelatorio(mesReferencia);
  const mesEncerrado = statusPeriodo === 'encerrado';
  const semanticoBarraMetaRelatorio = semanticoBarraMeta(diferencaMeta.atingido);

  const resumoGerencial = useMemo(
    () =>
      gerarResumoGerencialMensal({
        mesReferencia,
        faturamento: relatorio.faturamento,
        resultado: relatorio.resultado,
        margem: relatorio.margem,
        metaFaturamentoMensal,
        percentualMeta: diferencaMeta.atingido,
        pesoCustosFixos,
        classificacaoPeso: classificacaoPeso.classificacao,
        diasLancados: relatorio.diasLancados,
      }),
    [
      mesReferencia,
      relatorio,
      metaFaturamentoMensal,
      diferencaMeta.atingido,
      pesoCustosFixos,
      classificacaoPeso.classificacao,
    ],
  );

  const mesSemDados = mesSincronizado && !temMovimentacaoNoMes({
    diasLancados,
    totalMes,
    totalCustosVariaveisMes,
  });

  const handleExportarPdf = useCallback(() => {
    exportarRelatorioPdf({
      mesReferencia,
      nomeNegocio: negocioNome,
      faturamento: relatorio.faturamento,
      custosFixos: relatorio.custosFixos,
      custosVariaveis: relatorio.custosVariaveis,
      resultado: relatorio.resultado,
      margem: relatorio.margem,
      ticketMedio: relatorio.ticketMedio,
      diasLancados: relatorio.diasLancados,
      faturamentoPorPagamento: {
        credito: relatorio.totalCredito,
        debito: relatorio.totalDebito,
        pix: relatorio.totalPix,
        dinheiro: relatorio.totalDinheiro,
      },
      custosPorPagamento: porPagamento,
      metaFaturamentoMensal,
      percentualMeta: diferencaMeta.atingido,
      diferencaMetaFaltou: diferencaMeta.faltou,
      diferencaMetaSuperou: diferencaMeta.superou,
      pesoCustosFixos,
      classificacaoPeso,
      resumoGerencial: resumoGerencial.texto,
      melhorDia: diasDestaque.melhor,
      piorDia: diasDestaque.pior,
    });
  }, [
    mesReferencia,
    negocioNome,
    relatorio,
    porPagamento,
    metaFaturamentoMensal,
    diferencaMeta,
    pesoCustosFixos,
    classificacaoPeso,
    resumoGerencial.texto,
    diasDestaque,
  ]);

  if (isLoadingInicial) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-full max-w-sm ml-auto" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-28" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-end flex-wrap gap-3">
        <MonthSelector
          mesReferencia={mesReferencia}
          onChange={setMesReferencia}
          detalhe={carregandoMes ? 'Carregando...' : rotuloDiasRegistrados(relatorio.diasLancados)}
        />
        <ExportarRelatorioMenu
          onExportarPdf={handleExportarPdf}
          desabilitado={carregandoMes || !mesSincronizado}
        />
      </div>

      {mesSemDados && !carregandoMes && (
        <Alert className={`${badgeResumo.neutral} border`}>
          <AlertDescription className="text-sm">
            {mesEncerrado
              ? 'Não existem lançamentos para este mês. O PDF ainda pode ser gerado com os valores zerados.'
              : 'Ainda não há lançamentos neste mês. Assim que registrar, o painel atualiza automaticamente.'}
          </AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {carregandoMes ? (
          [1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-28" />)
        ) : (
          <>
            <Card className="bg-success/5 border-success/20">
              <CardContent className="pt-6">
                <p className="text-xs text-muted-foreground">Faturamento Total</p>
                <p className="text-2xl font-bold text-success">{formatarMoeda(relatorio.faturamento)}</p>
                <p className="text-xs text-muted-foreground">
                  {rotuloDiasRegistrados(relatorio.diasLancados)}
                </p>
              </CardContent>
            </Card>
            <Card className="bg-warning/5 border-warning/20">
              <CardContent className="pt-6">
                <p className="text-xs text-muted-foreground">Custos Fixos</p>
                <p className="text-2xl font-bold text-warning">{formatarMoeda(relatorio.custosFixos)}</p>
              </CardContent>
            </Card>
            <Card className="bg-warning/5 border-warning/20">
              <CardContent className="pt-6">
                <p className="text-xs text-muted-foreground">Custos Variáveis</p>
                {relatorio.custosVariaveis > 0 ? (
                  <p className="text-2xl font-bold text-warning">
                    {formatarMoeda(relatorio.custosVariaveis)}
                  </p>
                ) : (
                  <>
                    <p className="text-2xl font-bold text-muted-foreground">—</p>
                    <p className="text-xs text-muted-foreground mt-1 leading-snug">
                      Nenhum custo variável registrado neste mês.
                    </p>
                  </>
                )}
              </CardContent>
            </Card>
            <Card className={mesSemDados || relatorio.resultado >= 0 ? 'bg-success/5 border-success/20' : 'bg-destructive/5 border-destructive/20'}>
              <CardContent className="pt-6">
                <p className="text-xs text-muted-foreground">
                  {mesSemDados || relatorio.resultado >= 0 ? 'Lucro' : 'Prejuízo'}
                </p>
                <p className={`text-2xl font-bold ${mesSemDados || relatorio.resultado >= 0 ? 'text-success' : 'text-destructive'}`}>
                  {formatarMoeda(relatorio.resultado)}
                </p>
                <p className="text-xs text-muted-foreground">Margem: {formatarPorcentagem(relatorio.margem)}</p>
                {!mesSemDados && (
                  <p className="text-xs text-muted-foreground mt-2">
                    {relatorio.resultado < 0
                      ? `Faltaram ${formatarMoeda(Math.abs(relatorio.resultado))} para empatar o mês`
                      : mesEncerrado
                        ? `Você fechou com ${formatarMoeda(relatorio.resultado)} acima do ponto de equilíbrio`
                        : `Você está ${formatarMoeda(relatorio.resultado)} acima do ponto de equilíbrio`}
                  </p>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>

      {!carregandoMes && (
        <Alert className={`${badgeResumo[resumoGerencial.semantico]} border`}>
          <Info className="h-4 w-4" />
          <AlertDescription>
            <span className="font-medium text-sm text-foreground">
              {resumoGerencial.titulo}:{' '}
            </span>
            <span className="text-sm text-muted-foreground">{resumoGerencial.texto}</span>
          </AlertDescription>
        </Alert>
      )}

      {!carregandoMes && (diasDestaque.melhor || diasDestaque.pior) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {diasDestaque.melhor && (
            <Card>
              <CardContent className="pt-6">
                <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <Trophy size={14} className="shrink-0" />
                  Melhor dia
                </p>
                <p className="text-lg font-bold text-foreground">{formatarMoeda(diasDestaque.melhor.valor)}</p>
                <p className="text-xs text-muted-foreground">{diasDestaque.melhor.dataCurta}</p>
              </CardContent>
            </Card>
          )}
          {diasDestaque.pior && (
            <Card>
              <CardContent className="pt-6">
                <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <TrendingDown size={14} className="shrink-0" />
                  Pior dia
                </p>
                <p className="text-lg font-bold text-foreground">{formatarMoeda(diasDestaque.pior.valor)}</p>
                <p className="text-xs text-muted-foreground">{diasDestaque.pior.dataCurta}</p>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {carregandoMes ? (
        <Skeleton className="h-24" />
      ) : (
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <TrendingUp className="text-primary" size={20} />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Média faturada por dia</p>
                <p className="text-2xl font-bold">{formatarMoeda(relatorio.ticketMedio)}</p>
                <p className="text-xs text-muted-foreground">{rotuloDiasRegistrados(relatorio.diasLancados)} no mês</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {!carregandoMes && (relatorio.totalCredito > 0 || relatorio.totalDebito > 0 || relatorio.totalPix > 0 || relatorio.totalDinheiro > 0) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              🧾 Faturamento por Forma de Pagamento
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <CelulaPagamento rotulo="Crédito" valor={relatorio.totalCredito} total={relatorio.faturamento} />
              <CelulaPagamento rotulo="Débito" valor={relatorio.totalDebito} total={relatorio.faturamento} />
              <CelulaPagamento rotulo="PIX" valor={relatorio.totalPix} total={relatorio.faturamento} />
              <CelulaPagamento rotulo="Dinheiro" valor={relatorio.totalDinheiro} total={relatorio.faturamento} />
            </div>
          </CardContent>
        </Card>
      )}

      {carregandoMes ? (
        <Skeleton className="h-40" />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              💳 Custos Variáveis por Forma de Pagamento
            </CardTitle>
            <CardDescription>
              Mostra como os custos variáveis foram pagos no mês (em qual forma de pagamento saiu o dinheiro).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <CelulaPagamento rotulo="Crédito" valor={porPagamento.credito} total={relatorio.custosVariaveis} />
              <CelulaPagamento rotulo="Débito" valor={porPagamento.debito} total={relatorio.custosVariaveis} />
              <CelulaPagamento rotulo="PIX" valor={porPagamento.pix} total={relatorio.custosVariaveis} />
              <CelulaPagamento rotulo="Dinheiro" valor={porPagamento.dinheiro} total={relatorio.custosVariaveis} />
            </div>
            <div className="mt-3 p-3 bg-muted/30 rounded-lg flex justify-between items-center gap-3">
              <p className="text-xs text-muted-foreground font-medium">Total Custos Variáveis</p>
              {relatorio.custosVariaveis > 0 ? (
                <p className="font-bold">{formatarMoeda(relatorio.custosVariaveis)}</p>
              ) : (
                <p className="text-sm text-muted-foreground text-right">
                  Nenhum custo variável registrado neste mês.
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {!carregandoMes && !mesSemDados && metaFaturamentoMensal > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Target size={20} />
              Meta x Realizado
            </CardTitle>
            <CardDescription>
              Compare a meta de faturamento do mês com o que você realmente faturou.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 bg-muted/30 rounded-lg">
                <p className="text-xs text-muted-foreground">Meta do mês</p>
                <p className="font-bold">{formatarMoeda(metaFaturamentoMensal)}</p>
              </div>
              <div className="p-3 bg-muted/30 rounded-lg">
                <p className="text-xs text-muted-foreground">Realizado</p>
                <p className="font-bold text-success">{formatarMoeda(relatorio.faturamento)}</p>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">
                  Você já alcançou{' '}
                  <span className="font-semibold text-foreground">
                    {formatarPorcentagem(diferencaMeta.atingido)}
                  </span>{' '}
                  da meta
                </p>
                {diferencaMeta.atingido >= 100 && (
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full border font-medium ${badgeResumo.positive}`}
                  >
                    Meta atingida!
                  </span>
                )}
              </div>
              <div className="flex items-center gap-4">
                <div className="h-3 flex-1 bg-muted rounded-full overflow-hidden">
                  <div
                    className={cn(
                      'h-full transition-all',
                      corBarraPorSemantico[semanticoBarraMetaRelatorio],
                    )}
                    style={{ width: `${Math.min(100, Math.max(0, diferencaMeta.atingido))}%` }}
                  />
                </div>
                <span className="font-bold text-lg shrink-0 text-foreground">
                  {formatarPorcentagem(diferencaMeta.atingido)}
                </span>
              </div>
            </div>

            {diferencaMeta.faltou > 0 && (
              <div className="flex items-center justify-between p-3 bg-muted/30 rounded-lg">
                <span className="text-sm text-muted-foreground">Quanto falta</span>
                <span className="font-bold text-warning">{formatarMoeda(diferencaMeta.faltou)}</span>
              </div>
            )}
            {diferencaMeta.superou > 0 && (
              <div className="flex items-center justify-between p-3 bg-success/10 rounded-lg">
                <span className="text-sm text-muted-foreground">Você superou a meta em</span>
                <span className="font-bold text-success">{formatarMoeda(diferencaMeta.superou)}</span>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {!carregandoMes && relatorio.faturamento > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <BarChart3 size={20} />
              Peso dos custos fixos no faturamento
            </CardTitle>
            <CardDescription>
              Quanto dos custos fixos do negócio o faturamento do mês precisou cobrir.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between p-3 bg-muted/30 rounded-lg">
              <p className="text-sm text-muted-foreground">Custos fixos representam</p>
              <div className="text-right">
                <p className="text-xl font-bold">{formatarPorcentagem(pesoCustosFixos)}</p>
                <p className="text-xs font-medium text-muted-foreground">{classificacaoPeso.rotulo}</p>
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-2">{classificacaoPeso.mensagem}</p>
          </CardContent>
        </Card>
      )}

      {!loadingTodosMeses && relatorioPorMes.length > 0 && (
        <EvolucaoMesAMes
          itens={relatorioPorMes}
          mesSelecionadoKey={mesToKey(mesReferencia)}
        />
      )}

      <p className="text-xs text-muted-foreground text-center">
        💡 Todos os valores são calculados a partir dos registros salvos, nunca armazenados como total fixo.
      </p>
    </div>
  );
}
