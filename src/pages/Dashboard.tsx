import { useMemo, useState } from 'react';
import { useDashboard } from '@/hooks/useDashboard';
import { Package, DollarSign, TrendingUp, AlertTriangle, TrendingDown, Percent, Info, Pencil, BarChart3, ChevronDown, ChevronUp } from 'lucide-react';
import { useProductCatalog } from '@/hooks/useProductCatalog';
import { useCustosFixos, useConfiguracoes } from '@/hooks/useCustos';
import { useRelatorioTodosMeses, type RelatorioMensalItem } from '@/hooks/useRelatorioTodosMeses';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatarMoeda, formatarPorcentagem } from '@/lib/formatters';
import { useNavigate } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { format, parse } from 'date-fns';
import { ptBR } from 'date-fns/locale';

function num(v: string | number | undefined | null): number {
  if (v === null || v === undefined) return 0;
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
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

type DialogType = 'produtos' | 'risco' | null;

function DetalheRelatorioMensal({ r }: { r: RelatorioMensalItem }) {
  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div className="p-4 bg-success/10 rounded-lg">
          <p className="text-xs text-muted-foreground">Faturamento Total</p>
          <p className="text-xl font-bold text-success">{formatarMoeda(r.faturamento)}</p>
        </div>
        <div className="p-4 bg-destructive/10 rounded-lg">
          <p className="text-xs text-muted-foreground">Custos Fixos Totais</p>
          <p className="text-xl font-bold text-destructive">{formatarMoeda(r.custosFixos)}</p>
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
  const useApiKpi = dashDataSource === 'api' && !!dashApi;

  const {
    produtos,
    fichas,
    isLoading: loadingCatalog,
    dataSource: productsDataSource,
    isOffline: productsOffline,
    errorMessage: productsErrorMessage,
    refetch: refetchProducts,
  } = useProductCatalog('dashboard');
  const { totalCustosFixos, isLoading: loadingCustos } = useCustosFixos();
  const { vendasMensais } = useConfiguracoes();
  const { relatorioPorMes, isLoading: loadingRelatorio } = useRelatorioTodosMeses();
  
  const [dialogAberto, setDialogAberto] = useState<DialogType>(null);
  const [relatoriosAberto, setRelatoriosAberto] = useState(false);

  const custoFixoPorUnidade = vendasMensais > 0 ? totalCustosFixos / vendasMensais : 0;

  const produtosAnalisados: ProdutoAnalisado[] = useMemo(() => {
    return produtos.map(produto => {
      let custoProducao = 0;
      
      if (produto.tipo === 'revenda') {
        custoProducao = Number(produto.custo_compra || 0);
      } else {
        const ficha =
          produto.fichas_tecnicas?.[0] ??
          fichas.find((f) => f.produto_id === produto.id);
        if (ficha) {
          const rendimento = produto.rendimento || 1;
          custoProducao = Number(ficha.custo_total) / rendimento;
        }
      }

      const precoVenda = Number(produto.preco_venda);
      
      let taxasPercentuais = 0;
      let taxasFixas = 0;
      produto.produtos_taxas?.forEach(t => {
        const taxa = t.custos_variaveis;
        if (taxa) {
          if (taxa.tipo === 'percentual') {
            taxasPercentuais += Number(taxa.valor);
          } else {
            taxasFixas += Number(taxa.valor);
          }
        }
      });

      const valorTaxas = (precoVenda * taxasPercentuais / 100) + taxasFixas;
      const lucroLiquido = precoVenda - custoProducao - valorTaxas - custoFixoPorUnidade;
      const margemLiquida = precoVenda > 0 ? (lucroLiquido / precoVenda) * 100 : 0;

      return {
        id: produto.id,
        nome: produto.nome,
        tipo: produto.tipo,
        precoVenda,
        custoProducao,
        margemLiquida,
        lucroLiquido,
        emRisco: margemLiquida < 10 || lucroLiquido < 0,
      };
    }).filter(p => p.custoProducao > 0);
  }, [produtos, fichas, custoFixoPorUnidade]);

  const resumo = useMemo(() => {
    if (produtosAnalisados.length === 0) {
      return { totalProdutos: produtos.length, analisados: 0, emRisco: 0, margemMedia: 0, custoMedio: 0, maisLucrativo: null, menosLucrativo: null };
    }

    const emRisco = produtosAnalisados.filter(p => p.emRisco).length;
    const margemMedia = produtosAnalisados.reduce((acc, p) => acc + p.margemLiquida, 0) / produtosAnalisados.length;
    const custoMedio = produtosAnalisados.reduce((acc, p) => acc + p.custoProducao, 0) / produtosAnalisados.length;
    
    const ordenadosPorLucro = [...produtosAnalisados].sort((a, b) => b.lucroLiquido - a.lucroLiquido);
    const maisLucrativo = ordenadosPorLucro[0];
    const menosLucrativo = ordenadosPorLucro[ordenadosPorLucro.length - 1];

    return {
      totalProdutos: produtos.length,
      analisados: produtosAnalisados.length,
      emRisco,
      margemMedia,
      custoMedio,
      maisLucrativo,
      menosLucrativo,
    };
  }, [produtosAnalisados, produtos.length]);

  const produtosEmRisco = useMemo(() => 
    produtosAnalisados.filter(p => p.emRisco),
    [produtosAnalisados]
  );

  const maisLucrativoDisplay = useMemo(() => {
    if (useApiKpi && dashApi!.produtosMaisLucrativos?.length) {
      const p = dashApi!.produtosMaisLucrativos[0];
      return {
        id: p.id,
        nome: p.nome,
        lucroLiquido: num(p.lucroLiquido),
        margemLiquida: num(p.margemLiquidaPercentual),
        emRisco: false,
      };
    }
    return resumo.maisLucrativo;
  }, [useApiKpi, dashApi, resumo.maisLucrativo]);

  const menosLucrativoDisplay = useMemo(() => {
    if (useApiKpi && dashApi!.produtosEmRisco?.length) {
      const p = dashApi!.produtosEmRisco[0];
      return {
        id: p.id,
        nome: p.nome,
        lucroLiquido: num(p.lucroLiquido),
        margemLiquida: num(p.margemLiquidaPercentual),
        emRisco: true,
      };
    }
    return resumo.menosLucrativo;
  }, [useApiKpi, dashApi, resumo.menosLucrativo]);

  const ultimoRelatorio = useMemo(() => {
    if (!relatorioPorMes || relatorioPorMes.length === 0) return null;
    return relatorioPorMes[0];
  }, [relatorioPorMes]);

  const isLoading = loadingCatalog || loadingCustos || loadingDash;

  const kpiTotalProdutos = useApiKpi ? dashApi!.quantidadeProdutos : resumo.totalProdutos;
  const kpiResultadoMes = useApiKpi ? num(dashApi!.resultadoOperacional) : ultimoRelatorio?.resultado ?? 0;
  const kpiMargemMedia = useApiKpi ? num(dashApi!.margemMediaProdutos) : resumo.margemMedia;
  const kpiEmRisco = useApiKpi ? dashApi!.quantidadeProdutosEmRisco : resumo.emRisco;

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

  if (produtos.length === 0) {
    return (
      <div className="space-y-6">
        <h1 className="page-header">Dashboard</h1>
        <EmptyState
          icon={Package}
          titulo="Comece cadastrando seus produtos"
          descricao="Para ver o resumo de custos e lucros, primeiro cadastre seus ingredientes e produtos."
          acao={{
            label: 'Cadastrar Ingredientes',
            onClick: () => navigate('/ingredientes'),
          }}
        />
      </div>
    );
  }

  return (
    <TooltipProvider>
      <div className="space-y-6 animate-fade-in">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <h1 className="page-header mb-0">Dashboard</h1>
          {dashDataSource === 'api' && (
            <Badge variant="outline" className="w-fit border-success/40 text-success">
              KPIs financeiros: API Java
            </Badge>
          )}
          {dashDataSource === 'fallback' && !loadingDash && (
            <Badge variant="outline" className="w-fit border-warning/50 text-warning">
              KPIs financeiros: cálculo local (Supabase)
            </Badge>
          )}
          {productsDataSource === 'api' && (
            <Badge variant="outline" className="w-fit border-success/40 text-success">
              Catálogo produtos: API Java
            </Badge>
          )}
          {productsDataSource === 'supabase' && (
            <Badge variant="outline" className="w-fit border-muted-foreground/40 text-muted-foreground">
              Catálogo produtos: Supabase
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

        {/* Orientação inicial — ordem ideal de uso */}
        <Collapsible defaultOpen={false}>
          <Alert className="bg-muted/30 border-muted">
            <Info className="h-4 w-4" />
            <AlertDescription>
              <div>
                <CollapsibleTrigger asChild>
                  <button type="button" className="font-medium text-sm text-left hover:underline cursor-pointer">
                    Ordem ideal para começar no app
                  </button>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <ol className="list-decimal list-inside text-sm text-muted-foreground mt-2 space-y-1">
                    <li>Cadastrar ingredientes e embalagens</li>
                    <li>Cadastrar produtos</li>
                    <li>Criar fichas técnicas dos produtos produzidos</li>
                    <li>Lançar custos fixos e variáveis</li>
                    <li>Acompanhar metas e relatórios</li>
                  </ol>
                </CollapsibleContent>
              </div>
            </AlertDescription>
          </Alert>
        </Collapsible>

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

        {useApiKpi && dashApi!.avisos.length > 0 && (
          <Alert className="bg-amber-500/10 border-amber-500/30">
            <Info className="h-4 w-4 text-amber-700 dark:text-amber-400" />
            <AlertDescription>
              <ul className="list-disc list-inside text-sm text-muted-foreground space-y-0.5">
                {dashApi!.avisos.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card 
            className="cursor-pointer transition-all hover:border-primary/50 hover:shadow-md"
            onClick={() => setDialogAberto('produtos')}
          >
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10">
                  <Package className="text-primary" size={20} />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Total de Produtos</p>
                  <p className="text-2xl font-bold">{kpiTotalProdutos}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {useApiKpi || ultimoRelatorio ? (
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-lg ${kpiResultadoMes >= 0 ? 'bg-success/10' : 'bg-destructive/10'}`}>
                    <DollarSign className={kpiResultadoMes >= 0 ? 'text-success' : 'text-destructive'} size={20} />
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Resultado do mês</p>
                    <p className={`text-2xl font-bold ${kpiResultadoMes >= 0 ? 'text-success' : 'text-destructive'}`}>
                      {formatarMoeda(kpiResultadoMes)}
                    </p>
                    <p className="text-[10px] text-muted-foreground leading-tight">
                      Referente a{' '}
                      {useApiKpi
                        ? format(parse(`${dashApi!.mes}-01`, 'yyyy-MM-dd', new Date()), 'MMMM yyyy', { locale: ptBR })
                        : format(ultimoRelatorio!.mes, 'MMMM yyyy', { locale: ptBR })}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-destructive/10">
                    <DollarSign className="text-destructive" size={20} />
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Custo Médio</p>
                    <p className="text-2xl font-bold">{formatarMoeda(resumo.custoMedio)}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Card Margem Média com subtítulo */}
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-success/10">
                  <Percent className="text-success" size={20} />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-1">
                    <p className="text-sm text-muted-foreground">Margem Média</p>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Info size={14} className="text-muted-foreground cursor-help" />
                      </TooltipTrigger>
                      <TooltipContent className="max-w-xs">
                        <p>
                          Em média, quanto sobra de lucro a cada R$ 1,00 vendido, já considerando os custos fixos e variáveis.
                          Não é a margem de um produto específico, e sim do conjunto.
                        </p>
                      </TooltipContent>
                    </Tooltip>
                  </div>
                  <p className="text-2xl font-bold">{formatarPorcentagem(kpiMargemMedia)}</p>
                  <p className="text-[10px] text-muted-foreground leading-tight">
                    Visão geral da margem do seu negócio
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Card Em Risco com texto educativo */}
          <Card 
            className={`cursor-pointer transition-all hover:shadow-md ${kpiEmRisco > 0 ? 'border-destructive/50 hover:border-destructive' : 'hover:border-primary/50'}`}
            onClick={() => kpiEmRisco > 0 && setDialogAberto('risco')}
          >
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-lg ${kpiEmRisco > 0 ? 'bg-destructive/20' : 'bg-muted'}`}>
                  <AlertTriangle className={kpiEmRisco > 0 ? 'text-destructive' : 'text-muted-foreground'} size={20} />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Em Risco</p>
                  <p className="text-2xl font-bold">{kpiEmRisco} produtos</p>
                  <p className="text-[10px] text-muted-foreground leading-tight">
                    Preço abaixo do custo fixo médio ou margem líquida inferior a 10%
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tooltip sobre margens */}
        <Alert className="bg-muted/30 border-muted">
          <Info className="h-4 w-4" />
          <AlertDescription className="text-xs text-muted-foreground space-y-2">
            <p>
              As margens exibidas consideram o custo fixo médio por unidade, calculado a partir da média mensal de vendas.
              Produtos de baixo valor podem parecer negativos isoladamente, mas o equilíbrio costuma acontecer no volume total e no mix de vendas.
            </p>
            {useApiKpi && (
              <p className="flex flex-wrap gap-x-3 gap-y-1 pt-1 border-t border-muted/50">
                <span className="font-medium text-foreground/80">Dados do mês (API):</span>
                <span>Faturamento: {formatarMoeda(num(dashApi!.faturamentoTotal))}</span>
                <span>Meta: {formatarMoeda(num(dashApi!.metaMensal))}</span>
                <span>% meta: {formatarPorcentagem(num(dashApi!.percentualMeta))}</span>
                <span>Projeção: {formatarMoeda(num(dashApi!.projecaoFaturamento))}</span>
                <span>Custos fixos (efetivos): {formatarMoeda(num(dashApi!.totalCustosFixosEfetivos))}</span>
                <span>Despesas variáveis: {formatarMoeda(num(dashApi!.totalDespesasVariaveis))}</span>
                <span>Margem operacional: {formatarPorcentagem(num(dashApi!.margemOperacionalPercentual))}</span>
              </p>
            )}
          </AlertDescription>
        </Alert>

        {/* Bloco de orientação prática */}
        <Card className="bg-muted/40 border-dashed">
          <CardContent className="py-3">
            <p className="text-xs text-muted-foreground">
              {produtosEmRisco.length > 0 && ultimoRelatorio && ultimoRelatorio.resultado < 0 && (
                <>Seu mês está no vermelho e há {produtosEmRisco.length} produto(s) em risco. Comece revisando preços e custos na tela de precificação.</>
              )}
              {(!ultimoRelatorio || ultimoRelatorio.resultado >= 0) && produtosEmRisco.length > 0 && (
                <>Você tem {kpiEmRisco > 0 ? kpiEmRisco : produtosEmRisco.length} produto(s) com risco de prejuízo. Vale revisar preços ou reduzir custos desses itens.</>
              )}
              {ultimoRelatorio && ultimoRelatorio.resultado < 0 && produtosEmRisco.length === 0 && (
                <>O resultado do mês está negativo. Veja se é possível cortar alguns custos fixos/variáveis e ajustar preços de produtos com menor margem.</>
              )}
              {(!ultimoRelatorio || ultimoRelatorio.resultado >= 0) && produtosEmRisco.length === 0 && maisLucrativoDisplay && (
                <>Seu produto mais lucrativo hoje é "{maisLucrativoDisplay.nome}". Considere priorizar as vendas dele e de itens com margem parecida.</>
              )}
              {!ultimoRelatorio && produtosEmRisco.length === 0 && !maisLucrativoDisplay && (
                <>Use os dados acima como guia para ajustar custos, preços e foco de vendas ao longo do mês.</>
              )}
            </p>
          </CardContent>
        </Card>

        {/* Link para ajustar média de vendas */}
        <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          className="text-primary"
          onClick={() => navigate('/custos')}
        >
          <Pencil size={14} className="mr-2" />
          Ajustar média de vendas usada nos cálculos
        </Button>
        {useApiKpi && (
          <Button variant="ghost" size="sm" className="text-muted-foreground" type="button" onClick={() => refetch()}>
            Atualizar dados do servidor
          </Button>
        )}
        </div>

        {/* Destaques */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {maisLucrativoDisplay && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <TrendingUp className="text-success" size={18} />
                  Produto Mais Lucrativo
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex justify-between items-center">
                  <div>
                    <p className="font-semibold text-lg">{maisLucrativoDisplay.nome}</p>
                    <p className="text-sm text-muted-foreground">
                      Lucro: {formatarMoeda(maisLucrativoDisplay.lucroLiquido)} ({formatarPorcentagem(maisLucrativoDisplay.margemLiquida)})
                    </p>
                  </div>
                  <Badge className="bg-success">{formatarMoeda(maisLucrativoDisplay.lucroLiquido)}/un</Badge>
                </div>
              </CardContent>
            </Card>
          )}

          {menosLucrativoDisplay && maisLucrativoDisplay?.id !== menosLucrativoDisplay?.id && (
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
                    <p className="font-semibold text-lg">{menosLucrativoDisplay.nome}</p>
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
                          <span>{produto.nome}</span>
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
                      <td className="text-right py-2 text-destructive">{formatarMoeda(produto.custoProducao)}</td>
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
              Estes produtos têm preço abaixo do custo fixo médio ou margem líquida inferior a 10%. Revise os preços ou reduza os custos de produção.
            </p>
            <div className="space-y-3">
              {produtosEmRisco.map(produto => (
                <div key={produto.id} className="flex items-center justify-between p-3 bg-destructive/5 rounded-lg border border-destructive/20">
                  <div>
                    <p className="font-medium">{produto.nome}</p>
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
                          <div className="flex items-center gap-3 flex-wrap">
                            <span className="font-medium capitalize">
                              {format(r.mes, 'MMMM yyyy', { locale: ptBR })}
                            </span>
                            <span className="text-sm text-muted-foreground">
                              Faturamento: {formatarMoeda(r.faturamento)}
                            </span>
                            <span className={`text-sm font-medium ${r.resultado >= 0 ? 'text-success' : 'text-destructive'}`}>
                              {r.resultado >= 0 ? 'Lucro' : 'Prejuízo'}: {formatarMoeda(r.resultado)}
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
    </TooltipProvider>
  );
}
