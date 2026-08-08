import { useCallback, useEffect, useMemo, useState } from 'react';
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
import { DollarSign, TrendingUp, AlertTriangle, TrendingDown, BarChart3, ArrowRight, Target, Package } from 'lucide-react';
import { useProductCatalog } from '@/hooks/useProductCatalog';
import { useInsumos } from '@/hooks/useInsumos';
import { useProductHealth } from '@/hooks/useProductHealth';
import type { ProductHealth } from '@/lib/productHealth';
import { produtoEhProduzido } from '@/lib/productHealth';
import { useRelatorioTodosMeses } from '@/hooks/useRelatorioTodosMeses';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DashboardBoasVindas } from '@/components/dashboard/DashboardBoasVindas';
import { ModalComecePorAqui } from '@/components/dashboard/ModalComecePorAqui';
import { AssistenteInteligenteDashboard } from '@/components/dashboard/AssistenteInteligenteDashboard';
import {
  calcularPassosOnboarding,
  dashboardVazio,
  onboardingPendente,
  type OnboardingDashboardInput,
} from '@/lib/dashboard/onboardingDashboard';
import {
  construirAssistenteDashboard,
  type PendenciaAssistenteDashboardId,
} from '@/lib/dashboard/assistenteDashboard';
import { avaliarRecomendacaoMediaUnidades } from '@/lib/dashboard/recomendacaoMediaUnidades';
import { solicitarNavegacaoContextual } from '@/lib/navigation/navegacaoContextual';
import { formatarMoeda, formatarNomeExibicao, formatarPorcentagem } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '@/components/ui/PageHeader';
import { BannerErro } from '@/components/ui/BannerErro';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { format } from 'date-fns';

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
 * Avisos críticos restantes (exceto ficha técnica, que tem card próprio com CTA).
 */
function avisoEhCritico(aviso: string): boolean {
  if (avisoSobreFichaTecnica(aviso)) return false;
  return /não puderam ter a margem|nao puderam ter a margem|revenda.*custo|custo de compra/i.test(aviso);
}

function avisoSobreFichaTecnica(aviso: string): boolean {
  return /ficha técnica/i.test(aviso) && /ignorad/i.test(aviso);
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

  const { relatorioPorMes } = useRelatorioTodosMeses();
  
  const [dialogAberto, setDialogAberto] = useState<DialogType>(null);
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
  const abrirCadastroManual = useCallback(() => navigate('/ingredientes'), [navigate]);
  const abrirCentralImportacao = useCallback(() => navigate('/importacao'), [navigate]);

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

  const produtosSemFicha = useMemo(
    () =>
      productHealthReport.itens.filter(
        (i) => produtoEhProduzido(i.tipo) && !i.temFichaTecnica,
      ).length,
    [productHealthReport.itens],
  );

  const menosLucrativoDisplay = useMemo(() => {
    const critical = productHealthDashboard.produtosEmRisco[0];
    if (critical) {
      return {
        id: critical.produtoId,
        nome: critical.nome,
        lucroLiquido: critical.lucroPorUnidade,
        margemLiquida: critical.margemPercentual,
        emPrejuizo: critical.lucroPorUnidade < 0 || critical.margemPercentual < 0,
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
      emPrejuizo: pior.lucroPorUnidade < 0 || pior.margemPercentual < 0,
    };
  }, [productHealthDashboard.produtosEmRisco, productHealthReport.itens]);

  const ultimoRelatorio = useMemo(() => {
    if (!relatorioPorMes || relatorioPorMes.length === 0) return null;
    return relatorioPorMes[0];
  }, [relatorioPorMes]);

  const margemMediaPortfolio = useMemo(() => {
    const comMargem = productHealthReport.itens.filter(
      (i) => i.custoDisponivel && i.precoDefinido,
    );
    if (comMargem.length === 0) return null;
    const soma = comMargem.reduce((acc, i) => acc + i.margemPercentual, 0);
    return soma / comMargem.length;
  }, [productHealthReport.itens]);

  /** Maior / menor margem do catálogo (por % de margem), sem alterar regras de cálculo. */
  const destaquesMargemPortfolio = useMemo(() => {
    const comMargem = productHealthReport.itens.filter(
      (i) => i.custoDisponivel && i.precoDefinido,
    );
    if (comMargem.length === 0) return { maior: null, menor: null };
    const ordenados = [...comMargem].sort((a, b) => b.margemPercentual - a.margemPercentual);
    const maior = ordenados[0] ?? null;
    const menor =
      ordenados.length >= 2 ? ordenados[ordenados.length - 1] ?? null : null;
    return { maior, menor };
  }, [productHealthReport.itens]);

  const resumoPortfolio = useMemo(() => {
    const itens = productHealthReport.itens;
    const cadastrados = itens.length;
    const comFicha = itens.filter((i) => i.temFichaTecnica).length;
    const precificados = itens.filter((i) => i.precoDefinido).length;
    return { cadastrados, comFicha, precificados };
  }, [productHealthReport.itens]);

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
  const quantidadeEmRisco = kpiEmRisco > 0 ? kpiEmRisco : produtosEmRisco.length;

  const assistenteDashboard = useMemo(() => {
    // Volumes reais mensais ainda não estão disponíveis no produto.
    // Enquanto a série histórica não existir, a avaliação permanece em "sem-historico"
    // e o Assistente não recomenda revisar a média (sem justificativa = sem CTA).
    const recomendacaoMedia = avaliarRecomendacaoMediaUnidades({
      mediaCadastrada: null,
      volumesReaisMensais: [],
    });

    return construirAssistenteDashboard({
      produtosSemFicha,
      produtosEmRisco: quantidadeEmRisco,
      recomendacaoMedia,
    });
  }, [produtosSemFicha, quantidadeEmRisco]);

  const resultadoNegocioMes = useMemo(() => {
    if (useApiKpi) return num(dashApi!.resultadoOperacional);
    if (ultimoRelatorio) return ultimoRelatorio.resultado;
    return null;
  }, [useApiKpi, dashApi, ultimoRelatorio]);

  const irParaPrecificacaoComContexto = useCallback(() => {
    const produtoIds = produtosEmRisco.map((p) => p.id);
    const rota = solicitarNavegacaoContextual({
      origem: 'dashboard',
      pendencia: 'prejuizo',
      destino: 'precificacao',
      produtoIds,
      mensagemContexto: 'Você veio do Dashboard para revisar produtos com prejuízo.',
      mensagemOrientacao:
        'Existem produtos sendo vendidos com prejuízo. Utilize o Assistente Inteligente para localizar rapidamente esses produtos e revisar seus preços.',
    });
    setDialogAberto(null);
    navigate(rota);
  }, [navigate, produtosEmRisco]);

  const resolverPendenciaAssistente = useCallback(
    (id: PendenciaAssistenteDashboardId) => {
      if (id === 'sem-ficha') {
        navigate(
          solicitarNavegacaoContextual({
            origem: 'dashboard',
            pendencia: 'sem-ficha',
            destino: 'fichas-tecnicas',
            mensagemOrientacao: 'Os produtos sem ficha técnica estão listados aqui.',
          }),
        );
        return;
      }

      if (id === 'em-risco') {
        setDialogAberto('risco');
        return;
      }

      if (id === 'media-vendas') {
        navigate(
          solicitarNavegacaoContextual({
            origem: 'dashboard',
            pendencia: 'media-vendas',
            destino: 'custos',
            foco: 'media-vendas',
          }),
        );
      }
    },
    [navigate],
  );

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
          <PageHeader titulo="Dashboard" />
          <DashboardBoasVindas
            passos={passosOnboarding}
            onCadastrarIngredientes={() => navigate('/ingredientes')}
          />
        </div>
        <ModalComecePorAqui
          aberto={modalOnboardingAberto}
          onAbertoChange={setModalOnboardingAberto}
          onComecarCadastro={abrirCadastroManual}
          onImportarPlanilha={abrirCentralImportacao}
        />
      </>
    );
  }

  return (
    <TooltipProvider>
      <div className="space-y-6 animate-fade-in pb-16">
        <PageHeader
          titulo="Dashboard"
          acao={
            dashDataSource === 'fallback' && !loadingDash ? (
              <Badge variant="outline" className="w-fit border-warning/50 text-warning">
                KPIs financeiros: cálculo local
              </Badge>
            ) : undefined
          }
        />

        {productsOffline && productsErrorMessage && (
          <BannerErro
            mensagem={productsErrorMessage}
            onRetry={() => refetchProducts()}
            retryLabel="Recarregar produtos"
          />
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

        <AssistenteInteligenteDashboard
          resumo={assistenteDashboard}
          onResolverPendencia={resolverPendenciaAssistente}
        />

        {useApiKpi && (dashApi!.avisos ?? []).some(avisoEhCritico) && (
          <Alert className="bg-background border-critical-surface-foreground/30">
            <AlertTriangle className="h-4 w-4 text-critical-surface-foreground" />
            <AlertDescription>
              <ul className="list-disc list-inside text-sm text-critical-surface-foreground space-y-0.5">
                {(dashApi!.avisos ?? []).filter(avisoEhCritico).map((a) => (
                  <li key={a}>{formatarAvisoDashboard(a)}</li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}

        {/* Indicadores financeiros */}
        {useApiKpi && (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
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

            <Card
              className={cn(
                resultadoNegocioMes == null
                  ? 'bg-neutral-surface border-neutral-surface-foreground/30'
                  : resultadoNegocioMes >= 0
                    ? 'bg-gradient-to-br from-success/20 to-success/5 border-success/30'
                    : 'bg-critical-surface/40 border-critical-surface-foreground/30',
              )}
            >
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div
                    className={cn(
                      'p-3 rounded-xl shrink-0',
                      resultadoNegocioMes == null
                        ? 'bg-neutral-surface-foreground/15 text-neutral-surface-foreground'
                        : resultadoNegocioMes >= 0
                          ? 'bg-success/20 text-success'
                          : 'bg-critical-surface text-critical-surface-foreground',
                    )}
                  >
                    <DollarSign size={24} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm text-muted-foreground">Resultado do Negócio</p>
                    {resultadoNegocioMes == null ? (
                      <>
                        <p className="text-3xl font-bold text-foreground mt-0.5">—</p>
                        <p className="text-xs text-muted-foreground leading-tight mt-1">
                          Ainda sem resultado operacional neste mês.
                        </p>
                      </>
                    ) : (
                      <>
                        <p
                          className={cn(
                            'text-3xl font-bold',
                            resultadoNegocioMes >= 0
                              ? 'text-success'
                              : 'text-critical-surface-foreground',
                          )}
                        >
                          {formatarMoeda(resultadoNegocioMes)}
                        </p>
                        <p className="text-xs text-muted-foreground leading-tight mt-1">
                          {resultadoNegocioMes >= 0
                            ? 'Lucro acumulado neste mês.'
                            : 'Prejuízo acumulado neste mês.'}
                        </p>
                      </>
                    )}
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
            <Card className="border-attention-surface-foreground/30 bg-background">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2 text-attention-surface-foreground">
                  <TrendingDown className="text-attention-surface-foreground" size={18} />
                  Produto que precisa de atenção
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex justify-between items-start gap-4">
                  <div className="min-w-0 space-y-1">
                    <p className="font-semibold text-lg text-foreground">
                      {formatarNomeExibicao(menosLucrativoDisplay.nome)}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Lucro:{' '}
                      <span
                        className={
                          menosLucrativoDisplay.lucroLiquido < 0
                            ? 'text-critical-surface-foreground font-medium'
                            : undefined
                        }
                      >
                        {formatarMoeda(menosLucrativoDisplay.lucroLiquido)}
                      </span>
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Margem:{' '}
                      <span
                        className={
                          menosLucrativoDisplay.margemLiquida < 0
                            ? 'text-critical-surface-foreground font-medium'
                            : undefined
                        }
                      >
                        {formatarPorcentagem(menosLucrativoDisplay.margemLiquida)}
                      </span>
                    </p>
                    {menosLucrativoDisplay.emPrejuizo ? (
                      <p className="text-[11px] text-muted-foreground mt-1">
                        Este produto está sendo vendido abaixo do custo recomendado.
                      </p>
                    ) : menosLucrativoDisplay.margemLiquida < 10 ? (
                      <p className="text-[11px] text-attention-surface-foreground mt-1">
                        Margem muito apertada. Considere ajustar preço ou reduzir custos.
                      </p>
                    ) : null}
                  </div>
                  <Badge
                    variant="outline"
                    className={cn(
                      'shrink-0 border-attention-surface-foreground/40',
                      menosLucrativoDisplay.lucroLiquido < 0
                        ? 'text-critical-surface-foreground'
                        : 'text-attention-surface-foreground',
                    )}
                  >
                    {formatarMoeda(menosLucrativoDisplay.lucroLiquido)}/un
                  </Badge>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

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
              <Button variant="outline" onClick={irParaPrecificacaoComContexto}>
                Ir para Precificação
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Resumo Executivo — saúde operacional do portfólio */}
        <Card className="border-border/60 bg-muted/10 shadow-none">
          <CardHeader className="pb-2 pt-5">
            <CardTitle className="text-base font-semibold tracking-tight text-foreground flex items-center gap-2">
              <BarChart3 size={18} className="text-muted-foreground" />
              Resumo Executivo
            </CardTitle>
            <p className="text-sm text-muted-foreground mt-0.5">
              Estado operacional do catálogo.
            </p>
          </CardHeader>
          <CardContent className="space-y-5 pb-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2.5 rounded-xl border border-neutral-surface-foreground/15 bg-background/70 px-4 py-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-surface-foreground flex items-center gap-1.5">
                  <Package size={13} aria-hidden />
                  Portfólio
                </p>
                <ul className="space-y-2.5">
                  <li className="flex items-baseline justify-between gap-3">
                    <span className="text-sm text-muted-foreground">Produtos cadastrados</span>
                    <span className="text-sm font-medium text-foreground tabular-nums">
                      {resumoPortfolio.cadastrados}
                    </span>
                  </li>
                  <li className="flex items-baseline justify-between gap-3">
                    <span className="text-sm text-muted-foreground">Com ficha técnica</span>
                    <span className="text-sm font-medium text-foreground tabular-nums">
                      {resumoPortfolio.cadastrados > 0
                        ? `${resumoPortfolio.comFicha} de ${resumoPortfolio.cadastrados}`
                        : '0'}
                    </span>
                  </li>
                  <li className="flex items-baseline justify-between gap-3">
                    <span className="text-sm text-muted-foreground">Precificados</span>
                    <span className="text-sm font-medium text-foreground tabular-nums">
                      {resumoPortfolio.cadastrados > 0
                        ? `${resumoPortfolio.precificados} de ${resumoPortfolio.cadastrados}`
                        : '0'}
                    </span>
                  </li>
                </ul>
              </div>

              <div className="space-y-2.5 rounded-xl border border-positive-surface-foreground/20 bg-positive-surface/20 px-4 py-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-positive-surface-foreground flex items-center gap-1.5">
                  <TrendingUp size={13} aria-hidden />
                  Desempenho
                </p>
                <ul className="space-y-2.5">
                  <li className="flex items-baseline justify-between gap-3">
                    <span className="text-sm text-muted-foreground">Margem média</span>
                    <span
                      className={cn(
                        'text-sm font-semibold tabular-nums',
                        margemMediaPortfolio == null
                          ? 'text-muted-foreground'
                          : margemMediaPortfolio >= 0
                            ? 'text-positive-surface-foreground'
                            : 'text-critical-surface-foreground',
                      )}
                    >
                      {margemMediaPortfolio != null
                        ? formatarPorcentagem(margemMediaPortfolio)
                        : '—'}
                    </span>
                  </li>
                  <li className="flex items-baseline justify-between gap-3">
                    <span className="text-sm text-muted-foreground">Maior margem</span>
                    <span className="text-sm font-semibold text-positive-surface-foreground text-right truncate max-w-[58%]">
                      {destaquesMargemPortfolio.maior
                        ? `${formatarNomeExibicao(destaquesMargemPortfolio.maior.nome)} (${formatarPorcentagem(destaquesMargemPortfolio.maior.margemPercentual)})`
                        : '—'}
                    </span>
                  </li>
                  <li className="flex items-baseline justify-between gap-3">
                    <span className="text-sm text-muted-foreground">Menor margem</span>
                    <span
                      className={cn(
                        'text-sm font-semibold text-right truncate max-w-[58%]',
                        !destaquesMargemPortfolio.menor
                          ? 'text-muted-foreground'
                          : destaquesMargemPortfolio.menor.margemPercentual < 0
                            ? 'text-critical-surface-foreground'
                            : 'text-attention-surface-foreground',
                      )}
                    >
                      {destaquesMargemPortfolio.menor
                        ? `${formatarNomeExibicao(destaquesMargemPortfolio.menor.nome)} (${formatarPorcentagem(destaquesMargemPortfolio.menor.margemPercentual)})`
                        : '—'}
                    </span>
                  </li>
                </ul>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-muted-foreground"
                onClick={() => navigate('/relatorios')}
              >
                Abrir Central de Relatórios
                <ArrowRight size={14} className="ml-1.5" />
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
      {exibirOnboarding && (
        <ModalComecePorAqui
          aberto={modalOnboardingAberto}
          onAbertoChange={setModalOnboardingAberto}
          onComecarCadastro={abrirCadastroManual}
          onImportarPlanilha={abrirCentralImportacao}
        />
      )}
    </TooltipProvider>
  );
}
