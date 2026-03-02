import { useState, useMemo } from 'react';
import { BarChart3, DollarSign, TrendingUp, TrendingDown, CreditCard } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { formatarMoeda, formatarPorcentagem } from '@/lib/formatters';
import { Skeleton } from '@/components/ui/skeleton';
import { MonthSelector } from '@/components/ui/MonthSelector';
import { useFaturamento } from '@/hooks/useFaturamento';
import { useCustosFixos } from '@/hooks/useCustos';
import { useCustosVariaveisMes } from '@/hooks/useCustosVariaveisMes';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

export default function Relatorios() {
  const [mesReferencia, setMesReferencia] = useState(new Date());

  const { faturamentos, totalMes, diasLancados, isLoading: loadingFat } = useFaturamento(mesReferencia);
  const { totalCustosFixos, isLoading: loadingFixos } = useCustosFixos();
  const { totalCustosVariaveisMes, porPagamento, isLoading: loadingVar } = useCustosVariaveisMes(mesReferencia);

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

  const isLoading = loadingFat || loadingFixos || loadingVar;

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
        <MonthSelector mesReferencia={mesReferencia} onChange={setMesReferencia} />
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
          </CardContent>
        </Card>
      </div>

      {/* Ticket Médio */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <TrendingUp className="text-primary" size={20} />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Ticket Médio Diário</p>
              <p className="text-2xl font-bold">{formatarMoeda(relatorio.ticketMedio)}</p>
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
            Custos variáveis do mês selecionado, agrupados por forma de pagamento.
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

      <p className="text-xs text-muted-foreground text-center">
        💡 Todos os valores são calculados a partir dos registros salvos, nunca armazenados como total fixo.
      </p>
    </div>
  );
}
