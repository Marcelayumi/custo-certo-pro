import { useState, useMemo, useEffect } from 'react';
import { TrendingUp, Target, BarChart3, Info } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { formatarMoeda, formatarPorcentagem } from '@/lib/formatters';
import { Skeleton } from '@/components/ui/skeleton';
import { MonthSelector } from '@/components/ui/MonthSelector';
import { useFaturamento } from '@/hooks/useFaturamento';
import { useCustosFixos } from '@/hooks/useCustos';
import { useCustosVariaveisMes } from '@/hooks/useCustosVariaveisMes';
import { useMesesComDados } from '@/hooks/useMesesComDados';
import { useRelatorioTodosMeses } from '@/hooks/useRelatorioTodosMeses';
import { useConfiguracoesNegocio } from '@/hooks/useConfiguracoesNegocio';
import { format, startOfMonth } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';

function mesToKey(d: Date) {
  return format(d, 'yyyy-MM');
}

export default function Relatorios() {
  const { meses, isLoading: loadingMeses } = useMesesComDados();
  const [mesReferencia, setMesReferencia] = useState(new Date());

  const opcoesMeses = useMemo(() => {
    if (meses.length > 0) return meses;
    return [startOfMonth(new Date())];
  }, [meses]);

  useEffect(() => {
    if (loadingMeses || opcoesMeses.length === 0) return;
    const keyAtual = mesToKey(mesReferencia);
    const existe = opcoesMeses.some(m => mesToKey(m) === keyAtual);
    if (!existe) setMesReferencia(opcoesMeses[0]);
  }, [loadingMeses, opcoesMeses, mesReferencia]);

  const { faturamentos, totalMes, diasLancados, isLoading: loadingFat } = useFaturamento(mesReferencia);
  const { totalCustosFixos, isLoading: loadingFixos } = useCustosFixos();
  const { totalCustosVariaveisMes, porPagamento, isLoading: loadingVar } = useCustosVariaveisMes(mesReferencia);
  const { relatorioPorMes, isLoading: loadingTodosMeses } = useRelatorioTodosMeses();
  const { metaFaturamentoMensal } = useConfiguracoesNegocio();

  const relatorio = useMemo(() => {
    const faturamentoTotal = totalMes;
    const resultado = faturamentoTotal - totalCustosFixos - totalCustosVariaveisMes;
    const margem = faturamentoTotal > 0 ? (resultado / faturamentoTotal) * 100 : 0;
    const ticketMedio = diasLancados > 0 ? faturamentoTotal / diasLancados : 0;

    const totalCredito = faturamentos.reduce((acc, f) => acc + Number(f.credito || 0), 0);
    const totalDebito = faturamentos.reduce((acc, f) => acc + Number(f.debito || 0), 0);
    const totalPix = faturamentos.reduce((acc, f) => acc + Number(f.pix || 0), 0);
    const totalDinheiro = faturamentos.reduce((acc, f) => acc + Number(f.dinheiro || 0), 0);

    return {
      faturamento: faturamentoTotal,
      custosFixos: totalCustosFixos,
      custosVariaveis: totalCustosVariaveisMes,
      resultado,
      margem,
      ticketMedio,
      diasLancados,
      totalCredito,
      totalDebito,
      totalPix,
      totalDinheiro,
    };
  }, [faturamentos, totalMes, totalCustosFixos, totalCustosVariaveisMes, diasLancados]);

  const isLoading = loadingFat || loadingFixos || loadingVar || loadingMeses;

  // Peso dos custos fixos no faturamento (%)
  const pesoCustosFixos = relatorio.faturamento > 0
    ? (relatorio.custosFixos / relatorio.faturamento) * 100
    : 0;

  // Texto de interpretação do mês (curto e prático)
  const interpretacaoMes = useMemo(() => {
    const { faturamento, custosFixos, resultado } = relatorio;
    if (resultado < 0) {
      return 'Este mês fechou em prejuízo. As despesas superaram o faturamento. Vale revisar custos e buscar aumentar as vendas.';
    }
    if (faturamento > 0 && custosFixos / faturamento > 0.6) {
      return 'O mês foi positivo, mas os custos fixos pesam bastante no faturamento. Fique de olho para não apertar a margem.';
    }
    if (resultado > 0 && relatorio.margem >= 15) {
      return 'Faturamento saudável e margem boa. O negócio está no caminho certo.';
    }
    if (resultado > 0) {
      return 'O mês fechou no azul. Continue acompanhando custos e vendas para manter o resultado.';
    }
    return 'Confira os números abaixo para entender melhor o desempenho do mês.';
  }, [relatorio]);

  if (isLoading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-28" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <h1 className="page-header">📊 Relatórios Mensais</h1>
        <div className="flex items-center gap-3 flex-wrap">
          <Select
            value={mesToKey(mesReferencia)}
            onValueChange={(value) => {
              const [y, m] = value.split('-').map(Number);
              setMesReferencia(new Date(y, m - 1, 1));
            }}
          >
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Selecionar mês" />
            </SelectTrigger>
            <SelectContent>
              {opcoesMeses.map((m) => (
                <SelectItem key={mesToKey(m)} value={mesToKey(m)}>
                  {format(m, 'MMMM yyyy', { locale: ptBR })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <MonthSelector mesReferencia={mesReferencia} onChange={setMesReferencia} />
        </div>
      </div>

      {/* Cards principais */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="bg-success/5 border-success/20">
          <CardContent className="pt-6">
            <p className="text-xs text-muted-foreground">Faturamento Total</p>
            <p className="text-2xl font-bold text-success">{formatarMoeda(relatorio.faturamento)}</p>
            <p className="text-xs text-muted-foreground">{relatorio.diasLancados} dias lançados</p>
          </CardContent>
        </Card>
        <Card className="bg-destructive/5 border-destructive/20">
          <CardContent className="pt-6">
            <p className="text-xs text-muted-foreground">Custos Fixos</p>
            <p className="text-2xl font-bold text-destructive">{formatarMoeda(relatorio.custosFixos)}</p>
          </CardContent>
        </Card>
        <Card className="bg-warning/5 border-warning/20">
          <CardContent className="pt-6">
            <p className="text-xs text-muted-foreground">Custos Variáveis</p>
            <p className="text-2xl font-bold text-warning">{formatarMoeda(relatorio.custosVariaveis)}</p>
          </CardContent>
        </Card>
        <Card className={relatorio.resultado >= 0 ? 'bg-success/5 border-success/20' : 'bg-destructive/5 border-destructive/20'}>
          <CardContent className="pt-6">
            <p className="text-xs text-muted-foreground">{relatorio.resultado >= 0 ? 'Lucro' : 'Prejuízo'}</p>
            <p className={`text-2xl font-bold ${relatorio.resultado >= 0 ? 'text-success' : 'text-destructive'}`}>
              {formatarMoeda(relatorio.resultado)}
            </p>
            <p className="text-xs text-muted-foreground">Margem: {formatarPorcentagem(relatorio.margem)}</p>
            <p className="text-xs text-muted-foreground mt-2">
              {relatorio.resultado < 0
                ? `Faltaram ${formatarMoeda(Math.abs(relatorio.resultado))} para empatar o mês`
                : `Você fechou com ${formatarMoeda(relatorio.resultado)} acima do ponto de equilíbrio`}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Interpretação do mês */}
      <Alert className="bg-muted/30 border-muted">
        <Info className="h-4 w-4" />
        <AlertDescription>
          <span className="font-medium text-sm text-foreground">Resumo do mês: </span>
          <span className="text-sm text-muted-foreground">{interpretacaoMes}</span>
        </AlertDescription>
      </Alert>

      {/* Média faturada por dia */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <TrendingUp className="text-primary" size={20} />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Média faturada por dia</p>
              <p className="text-2xl font-bold">{formatarMoeda(relatorio.ticketMedio)}</p>
              <p className="text-xs text-muted-foreground">{relatorio.diasLancados} dias lançados no mês</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Faturamento por forma de pagamento */}
      {(relatorio.totalCredito > 0 || relatorio.totalDebito > 0 || relatorio.totalPix > 0 || relatorio.totalDinheiro > 0) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              🧾 Faturamento por Forma de Pagamento
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="p-3 bg-muted/50 rounded-lg">
                <p className="text-xs text-muted-foreground">Crédito</p>
                <p className="font-semibold">{formatarMoeda(relatorio.totalCredito)}</p>
              </div>
              <div className="p-3 bg-muted/50 rounded-lg">
                <p className="text-xs text-muted-foreground">Débito</p>
                <p className="font-semibold">{formatarMoeda(relatorio.totalDebito)}</p>
              </div>
              <div className="p-3 bg-muted/50 rounded-lg">
                <p className="text-xs text-muted-foreground">PIX</p>
                <p className="font-semibold">{formatarMoeda(relatorio.totalPix)}</p>
              </div>
              <div className="p-3 bg-muted/50 rounded-lg">
                <p className="text-xs text-muted-foreground">Dinheiro</p>
                <p className="font-semibold">{formatarMoeda(relatorio.totalDinheiro)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Custos Variáveis por forma de pagamento */}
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
            <div className="p-3 bg-muted/50 rounded-lg">
              <p className="text-xs text-muted-foreground">Crédito</p>
              <p className="font-semibold">{formatarMoeda(porPagamento.credito)}</p>
            </div>
            <div className="p-3 bg-muted/50 rounded-lg">
              <p className="text-xs text-muted-foreground">Débito</p>
              <p className="font-semibold">{formatarMoeda(porPagamento.debito)}</p>
            </div>
            <div className="p-3 bg-muted/50 rounded-lg">
              <p className="text-xs text-muted-foreground">PIX</p>
              <p className="font-semibold">{formatarMoeda(porPagamento.pix)}</p>
            </div>
            <div className="p-3 bg-muted/50 rounded-lg">
              <p className="text-xs text-muted-foreground">Dinheiro</p>
              <p className="font-semibold">{formatarMoeda(porPagamento.dinheiro)}</p>
            </div>
          </div>
          <div className="mt-3 p-3 bg-muted/30 rounded-lg flex justify-between items-center">
            <p className="text-xs text-muted-foreground font-medium">Total Custos Variáveis</p>
            <p className="font-bold">{formatarMoeda(relatorio.custosVariaveis)}</p>
          </div>
        </CardContent>
      </Card>

      {/* Meta x Realizado */}
      {metaFaturamentoMensal > 0 && (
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
            <div className="flex items-center justify-between p-3 bg-primary/10 rounded-lg">
              <span className="text-sm font-medium">Atingido</span>
              <span className={`font-bold ${relatorio.faturamento >= metaFaturamentoMensal ? 'text-success' : 'text-warning'}`}>
                {formatarPorcentagem(relatorio.faturamento > 0 ? (relatorio.faturamento / metaFaturamentoMensal) * 100 : 0)}
              </span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Peso dos custos fixos no faturamento */}
      {relatorio.faturamento > 0 && (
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
              <p className="text-xl font-bold">{formatarPorcentagem(pesoCustosFixos)}</p>
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              {pesoCustosFixos > 60 ? 'Esse percentual está alto. Custos fixos pesados deixam pouco espaço para lucro.' : pesoCustosFixos > 40 ? 'Percentual moderado. Acompanhe para não subir demais.' : 'Percentual saudável em relação ao faturamento.'}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Evolução mensal */}
      {relatorioPorMes.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <TrendingUp size={20} />
              Evolução mês a mês
            </CardTitle>
            <CardDescription>
              Faturamento, custos totais e resultado dos últimos meses para você enxergar tendências.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {relatorioPorMes.slice(0, 12).map((r) => (
                <div key={r.mesKey} className="flex items-center justify-between p-3 bg-muted/20 rounded-lg text-sm">
                  <span className="font-medium capitalize">{format(r.mes, 'MMMM yyyy', { locale: ptBR })}</span>
                  <div className="flex items-center gap-4 text-muted-foreground">
                    <span>Fat: {formatarMoeda(r.faturamento)}</span>
                    <span>Custos: {formatarMoeda(r.custosFixos + r.custosVariaveis)}</span>
                    <span className={r.resultado >= 0 ? 'text-success font-medium' : 'text-destructive font-medium'}>
                      {r.resultado >= 0 ? 'Lucro' : 'Prej.'}: {formatarMoeda(r.resultado)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <p className="text-xs text-muted-foreground text-center">
        💡 Todos os valores são calculados a partir dos registros salvos, nunca armazenados como total fixo.
      </p>
    </div>
  );
}
