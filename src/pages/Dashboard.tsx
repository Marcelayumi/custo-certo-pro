import { useEffect, useMemo, useState } from 'react';
import { logApi } from '@/lib/api/config';
import { recordDashboardFichaSavedRefetch } from '@/lib/legacy/stabilizationMetrics';
import { FICHA_SAVED_EVENT, CONFIG_NEGOCIO_SAVED_EVENT, type FichaSavedEventDetail } from '@/lib/events/catalogEvents';
import { useDashboard } from '@/hooks/useDashboard';
import { useConfiguracoesNegocio } from '@/hooks/useConfiguracoesNegocio';
import { diasUteisDecorridosNoMes, calcularMediaEProjecao } from '@/lib/faturamento/projecaoFaturamento';
import { calcularMetaDiaria, type ResultadoMetaDiaria } from '@/lib/faturamento/metaDiaria';
import {
  AVISO_PROJECAO_PRELIMINAR,
  SUBTITULO_PROJECAO_MENSAL,
  exibirAvisoProjecaoPreliminar,
} from '@/lib/faturamento/projecaoFaturamentoUi';
import { DollarSign, TrendingUp, AlertTriangle, TrendingDown, Info, Pencil, BarChart3, ChevronDown, ChevronUp, ArrowRight, Target } from 'lucide-react';
import { useProductCatalog } from '@/hooks/useProductCatalog';
import { useInsumos } from '@/hooks/useInsumos';
import { useProductHealth } from '@/hooks/useProductHealth';
import type { ProductHealth } from '@/lib/productHealth';
import { useRelatorioTodosMeses } from '@/hooks/useRelatorioTodosMeses';
import type { RelatorioMensalItem } from '@/types/relatorio';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DashboardBoasVindas } from '@/components/dashboard/DashboardBoasVindas';
import { ModalComecePorAqui } from '@/components/dashboard/ModalComecePorAqui';
import {
  calcularPassosOnboarding,
  dashboardVazio,
  onboardingPendente,
  type OnboardingDashboardInput,
} from '@/lib/dashboard/onboardingDashboard';
import { formatarMoeda, formatarNomeExibicao, formatarPorcentagem } from '@/lib/formatters';
import { useNavigate } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

function num(v: string | number | undefined | null): number {
  if (v === null || v === undefined) return 0;
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function formatarAvisoDashboard(aviso: string): string {
  if (aviso === 'Meta mensal ainda não configurada.') {
    return 'Você ainda não definiu sua meta de faturamento para este mês.';
  }
  return aviso;
}

/**
 * Avisos "críticos" indicam dados faltantes que distorcem números reais exibidos no dashboard
 * (produtos ignorados no cálculo / margem não calculada). Recebem a cor de risco, não de atenção.
 */
function avisoEhCritico(aviso: string): boolean {
  return /ignorad|não puderam ter a margem|nao puderam ter a margem/i.test(aviso);
}

/** Margem com uma casa; usa 2 casas quando o valor é pequeno mas diferente de zero, evitando "0,0%" enganoso. */
function formatarMargemPrecisa(valor: number): string {
  if (valor !== 0 && Math.abs(valor) < 0.05) {
    return `${valor.toFixed(2)}%`;
  }
  return formatarPorcentagem(valor);
}

interface ProdutoAnalisado {
  id: string;
  nome: string;
  tipo: string;
  precoVenda: number;
  custoProducao: number;
  margemLiquida: number;
  lucroLiquido: number;
  emRisco: boolean;
}

function healthParaAnalisado(h: ProductHealth): ProdutoAnalisado {
  return {
    id: h.produtoId,
    nome: h.nome,
    tipo: h.tipo,
    precoVenda: h.precoVenda,
    custoProducao: h.custoProducao,
    margemLiquida: h.margemPercentual,
    lucroLiquido: h.lucroPorUnidade,
    emRisco: h.status === 'CRITICAL',
  };
}

type DialogType = 'produtos' | 'risco' | null;

function DetalheRelatorioMensal({ r }: { r: RelatorioMensalItem }) {
  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div className="p-4 bg-success/10 rounded-lg">
          <p className="text-xs text-muted-foreground">Faturamento Total</p>
          <p className="text-xl font-bold text-success">{formatarMoeda(r.faturamento)}</p>
        </div>
        <div className="p-4 bg-warning/10 rounded-lg">
          <p className="text-xs text-muted-foreground">Custos Fixos Totais</p>
          <p className="text-xl font-bold text-warning">{formatarMoeda(r.custosFixos)}</p>
        </div>
        <div className="p-4 bg-warning/10 rounded-lg">
          <p className="text-xs text-muted-foreground">Custos Variáveis Totais</p>
          <p className="text-xl font-bold text-warning">{formatarMoeda(r.custosVariaveis)}</p>
        </div>
        <div className={`p-4 rounded-lg ${r.resultado >= 0 ? 'bg-success/10' : 'bg-destructive/10'}`}>
          <p className="text-xs text-muted-foreground">{r.resultado >= 0 ? 'Lucro do Período' : 'Prejuízo do Período'}</p>
          <p className={`text-xl font-bold ${r.resultado >= 0 ? 'text-success' : 'text-destructive'}`}>
            {formatarMoeda(r.resultado)}
          </p>
        </div>
      </div>
      <div className="border-t pt-4 mb-4">
        <p className="text-sm font-medium mb-2">💳 Custos Variáveis por Forma de Pagamento</p>
        <p className="text-xs text-muted-foreground mb-3">
          Custos variáveis do mês, agrupados por forma de pagamento.
        </p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="p-3 bg-muted/50 rounded-lg">
            <p className="text-xs text-muted-foreground">Crédito</p>
            <p className="font-semibold">{formatarMoeda(r.porPagamento.credito)}</p>
          </div>
          <div className="p-3 bg-muted/50 rounded-lg">
            <p className="text-xs text-muted-foreground">Débito</p>
            <p className="font-semibold">{formatarMoeda(r.porPagamento.debito)}</p>
          </div>
          <div className="p-3 bg-muted/50 rounded-lg">
            <p className="text-xs text-muted-foreground">PIX</p>
            <p className="font-semibold">{formatarMoeda(r.porPagamento.pix)}</p>
          </div>
          <div className="p-3 bg-muted/50 rounded-lg">
            <p className="text-xs text-muted-foreground">Dinheiro</p>
            <p className="font-semibold">{formatarMoeda(r.porPagamento.dinheiro)}</p>
          </div>
        </div>
        <div className="mt-3 p-3 bg-muted/30 rounded-lg">
          <div className="flex justify-between items-center">
            <p className="text-xs text-muted-foreground font-medium">Total Custos Variáveis do mês</p>
            <p className="font-bold">{formatarMoeda(r.custosVariaveis)}</p>
          </div>
        </div>
      </div>
      {(r.totalCredito > 0 || r.totalDebito > 0 || r.totalPix > 0 || r.totalDinheiro > 0) && (
        <div className="border-t pt-4">
          <p className="text-sm font-medium mb-3">🧾 Faturamento por forma de pagamento</p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {r.totalCredito > 0 && (
              <div className="p-3 bg-muted/50 rounded-lg">
                <p className="text-xs text-muted-foreground">Crédito</p>
                <p className="font-semibold">{formatarMoeda(r.totalCredito)}</p>
              </div>
            )}
            {r.totalDebito > 0 && (
              <div className="p-3 bg-muted/50 rounded-lg">
                <p className="text-xs text-muted-foreground">Débito</p>
                <p className="font-semibold">{formatarMoeda(r.totalDebito)}</p>
              </div>
            )}
            {r.totalPix > 0 && (
              <div className="p-3 bg-muted/50 rounded-lg">
                <p className="text-xs text-muted-foreground">PIX</p>
                <p className="font-semibold">{formatarMoeda(r.totalPix)}</p>
              </div>
            )}
            {r.totalDinheiro > 0 && (
              <div className="p-3 bg-muted/50 rounded-lg">
                <p className="text-xs text-muted-foreground">Dinheiro</p>
                <p className="font-semibold">{formatarMoeda(r.totalDinheiro)}</p>
              </div>
            )}
          </div>
        </div>
      )}
      <p className="text-xs text-muted-foreground mt-4">
        💡 Valores referentes apenas a este mês/ano. Custos fixos usam o total ativo atual.
      </p>
    </>
  );
}

function classeCardMetaDeHoje(resultado: ResultadoMetaDiaria | null | undefined): string {
  if (!resultado) return 'bg-neutral-surface border-neutral-surface-foreground/30';
  if (resultado.status === 'sem_meta' || resultado.status === 'sem_dias') {
    return 'bg-neutral-surface border-neutral-surface-foreground/30';
  }
  if (resultado.semantico === 'positive') {
    return 'bg-gradient-to-br from-success/20 to-success/5 border-success/30';
  }
  if (resultado.semantico === 'attention') {
    return 'bg-attention-surface border-attention-surface-foreground/30';
  }
  return 'bg-neutral-surface border-neutral-surface-foreground/30';
}

function classeIconeMetaDeHoje(resultado: ResultadoMetaDiaria | null | undefined): string {
  if (!resultado) return 'bg-neutral-surface-foreground/15 text-neutral-surface-foreground';
  if (resultado.status === 'sem_meta' || resultado.status === 'sem_dias') {
    return 'bg-neutral-surface-foreground/15 text-neutral-surface-foreground';
  }
  if (resultado.semantico === 'positive') return 'bg-success/20 text-success';
  if (resultado.semantico === 'attention') {
    return 'bg-attention-surface-foreground/15 text-attention-surface-foreground';
  }
  return 'bg-neutral-surface-foreground/15 text-neutral-surface-foreground';
}

export default function Dashboard() {
  const navigate = useNavigate();
  const mesDashboard = useMemo(() => format(new Date(), 'yyyy-MM'), []);
  const {
    data: dashApi,
    isLoading: loadingDash,
    error: dashError,
    errorMessage: dashErrorMessage,
    isOffline,
    dataSource: dashDataSource,
    refetch,
  } = useDashboard(mesDashboard);
  const { metaFaturamentoMensal, diasFuncionamentoMes } = useConfiguracoesNegocio();
  const useApiKpi = dashDataSource === 'api' && !!dashApi;

  const {
    produtos,
    fichas,
    fichasResumo,
    isLoading: loadingCatalog,
    isOffline: productsOffline,
    errorMessage: productsErrorMessage,
    refetch: refetchProducts,
    refetchFichas,
  } = useProductCatalog('dashboard');
  const { insumos, isLoading: loadingInsumos } = useInsumos();

  useEffect(() => {
    const onFichaSaved = (event: Event) => {
      const detail = (event as CustomEvent<FichaSavedEventDetail>).detail;
      recordDashboardFichaSavedRefetch();
      logApi(
        'dashboard',
        `custocerto:ficha-saved → refetch KPIs + catálogo (save=${detail?.produtoId ?? '?'})`
      );
      void refetch();
      refetchProducts();
      refetchFichas();
    };
    const onConfigNegocioSaved = () => {
      logApi('dashboard', 'custocerto:config-negocio-saved → refetch KPIs');
      void refetch();
    };
    window.addEventListener(FICHA_SAVED_EVENT, onFichaSaved);
    window.addEventListener(CONFIG_NEGOCIO_SAVED_EVENT, onConfigNegocioSaved);
    return () => {
      window.removeEventListener(FICHA_SAVED_EVENT, onFichaSaved);
      window.removeEventListener(CONFIG_NEGOCIO_SAVED_EVENT, onConfigNegocioSaved);
    };
  }, [refetch, refetchProducts, refetchFichas]);

  const { relatorioPorMes, isLoading: loadingRelatorio } = useRelatorioTodosMeses();
  
  const [dialogAberto, setDialogAberto] = useState<DialogType>(null);
  const [relatoriosAberto, setRelatoriosAberto] = useState(false);
  const [modalOnboardingAberto, setModalOnboardingAberto] = useState(false);

  const onboardingInput = useMemo<OnboardingDashboardInput>(
    () => ({
      totalIngredientes: insumos.length,
      totalProdutos: produtos.length,
      fichasResumo,
      produtos,
    }),
    [insumos.length, produtos, fichasResumo],
  );

  const passosOnboarding = useMemo(
    () => calcularPassosOnboarding(onboardingInput),
    [onboardingInput],
  );

  const exibirOnboarding = onboardingPendente(onboardingInput);
  const exibirBoasVindas = dashboardVazio(onboardingInput);

  useEffect(() => {
    if (!loadingCatalog && !loadingInsumos && exibirOnboarding) {
      setModalOnboardingAberto(true);
    }
  }, [loadingCatalog, loadingInsumos, exibirOnboarding]);

  const { report: productHealthReport, dashboard: productHealthDashboard } = useProductHealth(
    produtos,
    fichas,
    dashApi,
    useApiKpi,
  );

  const produtosAnalisados = useMemo(
    () =>
      productHealthReport.itens
        .filter((i) => i.custoDisponivel && i.precoDefinido)
        .map(healthParaAnalisado),
    [productHealthReport],
  );

  const produtosEmRisco = useMemo(
    () => productHealthDashboard.produtosEmRisco.map(healthParaAnalisado),
    [productHealthDashboard.produtosEmRisco],
  );

  const maisLucrativoDisplay = productHealthDashboard.maisLucrativo;

  const menosLucrativoDisplay = useMemo(() => {
    const critical = productHealthDashboard.produtosEmRisco[0];
    if (critical) {
      return {
        id: critical.produtoId,
        nome: critical.nome,
        lucroLiquido: critical.lucroPorUnidade,
        margemLiquida: critical.margemPercentual,
        emRisco: true,
      };
    }
    const piores = [...productHealthReport.itens]
      .filter((i) => i.custoDisponivel && i.precoDefinido)
      .sort((a, b) => a.lucroPorUnidade - b.lucroPorUnidade);
    const pior = piores[0];
    if (!pior) return null;
    return {
      id: pior.produtoId,
      nome: pior.nome,
      lucroLiquido: pior.lucroPorUnidade,
      margemLiquida: pior.margemPercentual,
      emRisco: pior.status === 'CRITICAL',
    };
  }, [productHealthDashboard.produtosEmRisco, productHealthReport.itens]);

  const ultimoRelatorio = useMemo(() => {
    if (!relatorioPorMes || relatorioPorMes.length === 0) return null;
    return relatorioPorMes[0];
  }, [relatorioPorMes]);

  const mostrarMenorMargem = !!(
    menosLucrativoDisplay &&
    maisLucrativoDisplay &&
    maisLucrativoDisplay.produtoId !== menosLucrativoDisplay.id
  );

  const temProdutoLucrativo = !!maisLucrativoDisplay;

  const metaMensal = useApiKpi ? num(dashApi!.metaMensal) : metaFaturamentoMensal;
  const mesReferenciaDashboard = useMemo(() => new Date(), []);
  const diasUteisDecorridosDashboard = useMemo(
    () => diasUteisDecorridosNoMes(mesReferenciaDashboard, diasFuncionamentoMes),
    [mesReferenciaDashboard, diasFuncionamentoMes],
  );
  const projecaoPreliminarDashboard = exibirAvisoProjecaoPreliminar(
    mesReferenciaDashboard,
    diasUteisDecorridosDashboard,
  );

  const metaDeHojeDashboard = useMemo(() => {
    if (!useApiKpi) return null;

    const faturamentoAtual = num(dashApi!.faturamentoTotal);
    const { mediaDiaria, diasUteisDecorridos, diasUteisRestantes } = calcularMediaEProjecao(
      faturamentoAtual,
      mesReferenciaDashboard,
      diasFuncionamentoMes,
    );

    return calcularMetaDiaria({
      metaMensal,
      diasFuncionamento: diasFuncionamentoMes,
      faturamentoRealizado: faturamentoAtual,
      diasUteisDecorridos,
      diasUteisRestantes,
      mediaDiaria,
      mesReferencia: mesReferenciaDashboard,
    });
  }, [useApiKpi, dashApi, metaMensal, diasFuncionamentoMes, mesReferenciaDashboard]);

  // KPIs do dashboard têm fallback local — não bloquear a página inteira na API Java.
  const isLoading = loadingCatalog || loadingInsumos;

  const kpiEmRisco = productHealthDashboard.quantidadeEmRisco;

  if (isLoading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-28" />)}
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (exibirBoasVindas) {
    return (
      <>
        <div className="space-y-4">
          <h1 className="text-2xl font-bold text-foreground mb-2">Dashboard</h1>
          <DashboardBoasVindas
            passos={passosOnboarding}
            onCadastrarIngredientes={() => navigate('/ingredientes')}
          />
        </div>
        <ModalComecePorAqui
          aberto={modalOnboardingAberto}
          onAbertoChange={setModalOnboardingAberto}
        />
      </>
    );
  }

  return (
    <TooltipProvider>
      <div className="space-y-6 animate-fade-in pb-16">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <h1 className="page-header mb-0">Dashboard</h1>
          {dashDataSource === 'fallback' && !loadingDash && (
            <Badge variant="outline" className="w-fit border-warning/50 text-warning">
              KPIs financeiros: cálculo local
            </Badge>
          )}
        </div>

        {productsOffline && productsErrorMessage && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-lg border border-destructive/40 bg-destructive/10 text-sm">
            <div className="flex items-start gap-2 flex-1">
              <AlertTriangle className="h-4 w-4 text-destructive shrink-0 mt-0.5" />
              <p className="text-destructive">{productsErrorMessage}</p>
            </div>
            <Button variant="outline" size="sm" onClick={() => refetchProducts()}>
              Recarregar produtos
            </Button>
          </div>
        )}

        {isOffline && (
          <Alert variant="destructive" className="border-destructive/50">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <span>
                {dashErrorMessage ??
                  'Não foi possível carregar os dados do servidor. Os cards usam o cálculo local (Supabase) enquanto isso.'}
              </span>
              <Button type="button" variant="outline" size="sm" className="shrink-0 border-destructive/40" onClick={() => refetch()}>
                Tentar novamente
              </Button>
            </AlertDescription>
          </Alert>
        )}

        {useApiKpi && dashApi!.avisos.some(avisoEhCritico) && (
          <Alert className="bg-background border-critical-surface-foreground/30">
            <AlertTriangle className="h-4 w-4 text-critical-surface-foreground" />
            <AlertDescription>
              <ul className="list-disc list-inside text-sm text-critical-surface-foreground space-y-0.5">
                {dashApi!.avisos.filter(avisoEhCritico).map((a) => (
                  <li key={a}>{formatarAvisoDashboard(a)}</li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}

        {useApiKpi && dashApi!.avisos.some((a) => !avisoEhCritico(a)) && (
          <Alert className="bg-attention-surface border-attention-surface-foreground/30">
            <Info className="h-4 w-4 text-attention-surface-foreground" />
            <AlertDescription>
              <ul className="list-disc list-inside text-sm text-muted-foreground space-y-0.5">
                {dashApi!.avisos.filter((a) => !avisoEhCritico(a)).map((a) => (
                  <li key={a}>{formatarAvisoDashboard(a)}</li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}

        {/* Resumo executivo — as 3 perguntas principais do empreendedor */}
        {useApiKpi && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card className="bg-gradient-to-br from-success/20 to-success/5 border-success/30">
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="p-3 rounded-xl bg-success/20 shrink-0">
                    <DollarSign className="text-success" size={24} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm text-muted-foreground">Faturamento Atual</p>
                    <p className="text-3xl font-bold text-success">{formatarMoeda(num(dashApi!.faturamentoTotal))}</p>
                    <p className="text-xs text-muted-foreground leading-tight mt-1">
                      Acumulado neste mês.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className={classeCardMetaDeHoje(metaDeHojeDashboard)}>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className={`p-3 rounded-xl shrink-0 ${classeIconeMetaDeHoje(metaDeHojeDashboard)}`}>
                    <Target size={24} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-muted-foreground">
                      {metaDeHojeDashboard?.titulo ?? 'Meta de Hoje'}
                    </p>

                    {metaDeHojeDashboard?.status === 'sem_meta' ? (
                      <>
                        <p className="text-3xl font-bold text-foreground mt-0.5">—</p>
                        <p className="text-xs text-muted-foreground leading-tight mt-1">
                          {metaDeHojeDashboard.descricao}
                        </p>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="mt-2 h-8"
                          onClick={() => navigate('/metas')}
                        >
                          Configurar meta
                        </Button>
                      </>
                    ) : metaDeHojeDashboard?.status === 'sem_dias' ? (
                      <>
                        <p className="text-3xl font-bold text-foreground mt-0.5">—</p>
                        <p className="text-xs text-muted-foreground leading-tight mt-1">
                          {metaDeHojeDashboard.descricao}
                        </p>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="mt-2 h-8"
                          onClick={() => navigate('/metas')}
                        >
                          Configurar dias
                        </Button>
                      </>
                    ) : metaDeHojeDashboard?.status === 'meta_atingida' ? (
                      <>
                        <p className="text-3xl font-bold text-success mt-0.5">100%</p>
                        <p className="text-xs text-muted-foreground leading-tight mt-1">
                          Por dia trabalhado para atingir a meta.
                        </p>
                        <p className="text-xs text-success leading-tight mt-1">
                          {metaDeHojeDashboard.mensagem}
                        </p>
                      </>
                    ) : metaDeHojeDashboard?.status === 'meta_ultrapassada' ? (
                      <>
                        <p className="text-3xl font-bold text-success mt-0.5">
                          {formatarPorcentagem(metaDeHojeDashboard.percentualAtingido)}
                        </p>
                        <p className="text-xs text-muted-foreground leading-tight mt-1">
                          Por dia trabalhado para atingir a meta.
                        </p>
                        <p className="text-xs text-success leading-tight mt-1">
                          {metaDeHojeDashboard.mensagem}
                        </p>
                      </>
                    ) : metaDeHojeDashboard?.status === 'periodo_encerrado' ? (
                      <>
                        <p className="text-3xl font-bold text-foreground mt-0.5">—</p>
                        <p className="text-xs text-muted-foreground leading-tight mt-1">
                          Por dia trabalhado para atingir a meta.
                        </p>
                        <p className="text-xs text-attention-surface-foreground leading-tight mt-1">
                          {metaDeHojeDashboard.mensagem}
                        </p>
                      </>
                    ) : metaDeHojeDashboard ? (
                      <>
                        <p className="text-3xl font-bold text-foreground">
                          {formatarMoeda(metaDeHojeDashboard.valorPrincipal ?? 0)}
                        </p>
                        <p className="text-xs text-muted-foreground leading-tight mt-1">
                          Por dia trabalhado para atingir a meta.
                        </p>
                        {metaDeHojeDashboard.complemento && (
                          <p className="text-xs text-muted-foreground leading-tight mt-1">
                            {metaDeHojeDashboard.complemento}
                          </p>
                        )}
                      </>
                    ) : null}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-neutral-surface border-neutral-surface-foreground/30">
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="p-3 rounded-xl bg-neutral-surface-foreground/15 shrink-0">
                    <TrendingUp className="text-neutral-surface-foreground" size={24} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm text-muted-foreground">Projeção Mensal</p>
                    <p className="text-3xl font-bold text-neutral-surface-foreground">{formatarMoeda(num(dashApi!.projecaoFaturamento))}</p>
                    <p className="text-xs text-muted-foreground leading-tight mt-1">
                      {SUBTITULO_PROJECAO_MENSAL}
                    </p>
                    {projecaoPreliminarDashboard && (
                      <p className="text-xs text-attention-surface-foreground leading-tight mt-1">
                        {AVISO_PROJECAO_PRELIMINAR}
                      </p>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Card de recomendação: revisar média de vendas */}
        {useApiKpi && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-lg border border-attention-surface-foreground/30 bg-attention-surface px-4 py-3">
            <div className="flex items-start gap-3 flex-1">
              <div className="p-1.5 rounded-lg bg-attention-surface-foreground/15 text-attention-surface-foreground shrink-0">
                <Pencil size={16} />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">Revisar média de vendas</p>
                <p className="text-xs text-muted-foreground">
                  Atualize a média utilizada nos cálculos para manter as projeções do Dashboard mais próximas da realidade.
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="shrink-0 border-attention-surface-foreground/40 bg-background text-attention-surface-foreground hover:bg-attention-surface hover:text-attention-surface-foreground"
              onClick={() => navigate('/custos')}
            >
              Revisar agora
            </Button>
          </div>
        )}

        {/* Bloco de orientação prática (situações sem risco) */}
        {produtosEmRisco.length === 0 && (
          <Card className="bg-muted/40 border-dashed">
            <CardContent className="py-3">
              <p className="text-xs text-muted-foreground">
                {ultimoRelatorio && ultimoRelatorio.resultado < 0 && (
                  <>O resultado do mês está negativo. Veja se é possível cortar alguns custos fixos/variáveis e ajustar preços de produtos com menor margem.</>
                )}
                {(!ultimoRelatorio || ultimoRelatorio.resultado >= 0) && maisLucrativoDisplay && (
                  <>Seu produto mais lucrativo hoje é &quot;{formatarNomeExibicao(maisLucrativoDisplay.nome)}&quot;. Considere priorizar as vendas dele e de itens com margem parecida.</>
                )}
                {!ultimoRelatorio && !maisLucrativoDisplay && (
                  <>Use os dados acima como guia para ajustar custos, preços e foco de vendas ao longo do mês.</>
                )}
              </p>
            </CardContent>
          </Card>
        )}

        {/* Destaques */}
        <div className={`grid gap-6 ${mostrarMenorMargem ? 'lg:grid-cols-2' : 'grid-cols-1'}`}>
          {temProdutoLucrativo ? (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <TrendingUp className="text-success" size={18} />
                  Produto Mais Lucrativo
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-semibold text-lg truncate">{formatarNomeExibicao(maisLucrativoDisplay!.nome)}</p>
                    <p className="text-sm text-muted-foreground">
                      Este é o item que mais contribui para o seu lucro hoje.
                    </p>
                  </div>
                  <div className="flex items-center gap-6 shrink-0">
                    <div>
                      <p className="text-xs text-muted-foreground">Lucro por unidade</p>
                      <p className="text-lg font-bold text-success">{formatarMoeda(maisLucrativoDisplay!.lucroPorUnidade)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Margem</p>
                      <p className="text-lg font-bold text-success">{formatarMargemPrecisa(maisLucrativoDisplay!.margemPercentual)}</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card className="border-dashed">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2 text-muted-foreground">
                  <TrendingUp size={18} />
                  Produto Mais Lucrativo
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  Ainda não encontramos um produto com lucro positivo por unidade. Isso costuma acontecer quando o preço de venda está abaixo dos custos ou ainda não foi definido.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="border-attention-surface-foreground/40 bg-attention-surface text-attention-surface-foreground hover:bg-attention-surface hover:text-attention-surface-foreground"
                  onClick={() => navigate('/precificacao')}
                >
                  Revisar preços dos produtos
                  <ArrowRight size={14} className="ml-1.5" />
                </Button>
              </CardContent>
            </Card>
          )}

          {mostrarMenorMargem && (
            <Card className={menosLucrativoDisplay.emRisco ? 'border-destructive/50' : ''}>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <TrendingDown className={menosLucrativoDisplay.emRisco ? 'text-destructive' : 'text-warning'} size={18} />
                  Produto com Menor Margem
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex justify-between items-center">
                  <div>
                    <p className="font-semibold text-lg">{formatarNomeExibicao(menosLucrativoDisplay.nome)}</p>
                    <p className="text-sm text-muted-foreground">
                      Lucro: {formatarMoeda(menosLucrativoDisplay.lucroLiquido)} ({formatarPorcentagem(menosLucrativoDisplay.margemLiquida)})
                    </p>
                    {menosLucrativoDisplay.margemLiquida < 0 && (
                      <p className="text-[11px] text-destructive mt-1">
                        Este produto está dando prejuízo. Vale revisar o preço de venda e os custos.
                      </p>
                    )}
                    {menosLucrativoDisplay.margemLiquida >= 0 && menosLucrativoDisplay.margemLiquida < 10 && (
                      <p className="text-[11px] text-warning mt-1">
                        Margem muito apertada. Considere ajustar preço ou reduzir custos.
                      </p>
                    )}
                  </div>
                  <Badge variant={menosLucrativoDisplay.emRisco ? 'destructive' : 'outline'}>
                    {formatarMoeda(menosLucrativoDisplay.lucroLiquido)}/un
                  </Badge>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Produtos em risco — problema específico + orientação (complementa o indicador "Em Risco") */}
        {produtosEmRisco.length > 0 && (
          <Card className="border-destructive/30">
            <CardContent className="pt-6">
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="flex items-start gap-3 flex-1">
                  <div className="p-2 rounded-lg bg-destructive/10 text-destructive shrink-0">
                    <AlertTriangle size={20} />
                  </div>
                  <div>
                    <p className="font-semibold text-destructive">Produtos com risco de prejuízo</p>
                    <p className="text-sm text-foreground/80 mt-0.5">
                      {(kpiEmRisco > 0 ? kpiEmRisco : produtosEmRisco.length) === 1
                        ? 'Encontramos 1 produto que pode estar reduzindo o lucro do seu negócio.'
                        : `Encontramos ${kpiEmRisco > 0 ? kpiEmRisco : produtosEmRisco.length} produtos que podem estar reduzindo o lucro do seu negócio.`}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Vale revisar o preço antes que afete seus resultados.
                    </p>
                  </div>
                </div>
                <Button
                  variant="destructive"
                  size="sm"
                  className="shrink-0"
                  onClick={() => setDialogAberto('risco')}
                >
                  Ver produtos em risco
                  <ArrowRight size={14} className="ml-1.5" />
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Dialog: Todos os Produtos */}
        <Dialog open={dialogAberto === 'produtos'} onOpenChange={() => setDialogAberto(null)}>
          <DialogContent className="sm:max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Package size={20} />
                Visão Geral dos Produtos
              </DialogTitle>
            </DialogHeader>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-2 font-medium">Produto</th>
                    <th className="text-right py-2 font-medium">Custo</th>
                    <th className="text-right py-2 font-medium">Venda</th>
                    <th className="text-right py-2 font-medium">Lucro</th>
                    <th className="text-right py-2 font-medium">Margem</th>
                  </tr>
                </thead>
                <tbody>
                  {produtosAnalisados.sort((a, b) => b.margemLiquida - a.margemLiquida).map(produto => (
                    <tr
                      key={produto.id}
                      className={`border-b last:border-0 ${produto.emRisco ? 'bg-destructive/5' : ''}`}
                    >
                      <td className="py-2">
                        <div className="flex items-center gap-2">
                          <span>{formatarNomeExibicao(produto.nome)}</span>
                          {produto.emRisco && (
                            <>
                              <AlertTriangle className="text-destructive" size={14} />
                              <Badge variant="destructive" className="text-[10px] font-normal">
                                Em risco
                              </Badge>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="text-right py-2 text-warning">{formatarMoeda(produto.custoProducao)}</td>
                      <td className="text-right py-2">{formatarMoeda(produto.precoVenda)}</td>
                      <td className={`text-right py-2 font-medium ${produto.lucroLiquido >= 0 ? 'text-success' : 'text-destructive'}`}>
                        {formatarMoeda(produto.lucroLiquido)}
                      </td>
                      <td className={`text-right py-2 ${produto.margemLiquida >= 20 ? 'text-success' : produto.margemLiquida >= 10 ? 'text-warning' : 'text-destructive'}`}>
                        {formatarPorcentagem(produto.margemLiquida)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end pt-4">
              <Button variant="outline" onClick={() => navigate('/produtos')}>
                Gerenciar Produtos
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Dialog: Produtos em Risco */}
        <Dialog open={dialogAberto === 'risco'} onOpenChange={() => setDialogAberto(null)}>
          <DialogContent className="sm:max-w-xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-destructive">
                <AlertTriangle size={20} />
                Produtos com Risco de Prejuízo
              </DialogTitle>
            </DialogHeader>
            <p className="text-sm text-muted-foreground mb-4">
              Estes produtos têm margem líquida inferior a 10% ou lucro negativo por unidade. Revise os preços ou reduza os custos de produção.
            </p>
            <div className="space-y-3">
              {produtosEmRisco.map(produto => (
                <div key={produto.id} className="flex items-center justify-between p-3 bg-destructive/5 rounded-lg border border-destructive/20">
                  <div>
                    <p className="font-medium">{formatarNomeExibicao(produto.nome)}</p>
                    <p className="text-sm text-muted-foreground">
                      Custo: {formatarMoeda(produto.custoProducao)} | Venda: {formatarMoeda(produto.precoVenda)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={`font-bold ${produto.lucroLiquido < 0 ? 'text-destructive' : 'text-warning'}`}>
                      {formatarMoeda(produto.lucroLiquido)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatarPorcentagem(produto.margemLiquida)} margem
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex justify-end pt-4">
              <Button variant="outline" onClick={() => navigate('/precificacao')}>
                Ir para precificação
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Relatórios Mensais: uma linha expansível por mês com dados */}
        {(loadingRelatorio || relatorioPorMes.length > 0) && (
          <Card>
            <CardHeader
              className="cursor-pointer select-none flex flex-row items-center justify-between gap-2 py-6 transition-colors hover:bg-muted/40 rounded-t-lg"
              onClick={() => setRelatoriosAberto((prev) => !prev)}
            >
              <CardTitle className="text-lg flex items-center gap-2">
                <BarChart3 size={20} />
                Relatórios
              </CardTitle>
              <span className="text-muted-foreground shrink-0" aria-hidden="true">
                {relatoriosAberto ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
              </span>
            </CardHeader>
            {relatoriosAberto && (
              <CardContent>
                {loadingRelatorio ? (
                  <Skeleton className="h-24 w-full" />
                ) : (
                  <Accordion type="single" collapsible defaultValue="">
                    {relatorioPorMes.map((r) => (
                      <AccordionItem key={r.mesKey} value={r.mesKey}>
                        <AccordionTrigger className="hover:no-underline">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-medium capitalize">
                              {format(r.mes, 'MMMM yyyy', { locale: ptBR })}
                            </span>
                            <span
                              className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${r.resultado >= 0 ? 'bg-success/15 text-success' : 'bg-destructive/15 text-destructive'}`}
                            >
                              {r.resultado >= 0 ? 'Lucro' : 'Prejuízo'}
                            </span>
                          </div>
                        </AccordionTrigger>
                        <AccordionContent>
                          <DetalheRelatorioMensal r={r} />
                        </AccordionContent>
                      </AccordionItem>
                    ))}
                  </Accordion>
                )}
              </CardContent>
            )}
          </Card>
        )}
      </div>
      {exibirOnboarding && (
        <ModalComecePorAqui
          aberto={modalOnboardingAberto}
          onAbertoChange={setModalOnboardingAberto}
        />
      )}
    </TooltipProvider>
  );
}
