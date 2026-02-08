import { useState, useMemo, useEffect } from 'react';
import { Target, TrendingUp, Calendar, DollarSign, CreditCard, Banknote, ChevronDown, ChevronUp, Save, Plus, Trash2, Zap, Clock, Pencil, Smartphone, FileText, BarChart3 } from 'lucide-react';
import { useConfiguracoesNegocio } from '@/hooks/useConfiguracoesNegocio';
import { useFaturamento } from '@/hooks/useFaturamento';
import { useConfiguracoes, useCustosFixos, useCustosVariaveis } from '@/hooks/useCustos';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { InputMoeda } from '@/components/ui/InputMoeda';
import { formatarMoeda, formatarPorcentagem } from '@/lib/formatters';
import { Skeleton } from '@/components/ui/skeleton';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { format, startOfMonth, endOfMonth, subMonths } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Legend } from 'recharts';
import { Alert, AlertDescription } from '@/components/ui/alert';

export default function MetasCrescimento() {
  const { 
    config, 
    isLoading: loadingConfig, 
    atualizar: atualizarConfig, 
    metaFaturamentoMensal, 
    volumeMensalEstimado,
    diasFuncionamentoMes,
  } = useConfiguracoesNegocio();
  const { vendasMensais } = useConfiguracoes();
  const { totalCustosFixos } = useCustosFixos();
  const { custosVariaveis } = useCustosVariaveis();
  
  const totalCustosVariaveisMensal = useMemo(() => {
    return custosVariaveis
      .filter(c => c.ativo)
      .reduce((acc, c) => acc + Number(c.valor), 0);
  }, [custosVariaveis]);
  
  const { 
    faturamentos, 
    isLoading: loadingFaturamento, 
    salvar, 
    remover,
    atualizar: atualizarFaturamento,
    totalMes, 
    diasLancados, 
    mediaDiaria, 
    projecaoMensal,
    diasRestantes,
  } = useFaturamento();

  const [metaInput, setMetaInput] = useState<number>(0);
  const [diasFuncInput, setDiasFuncInput] = useState<number>(26);
  const [detalharPagamento, setDetalharPagamento] = useState(true);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [lancamentosAbertos, setLancamentosAbertos] = useState(false);
  
  const [novoFaturamento, setNovoFaturamento] = useState({
    data: format(new Date(), 'yyyy-MM-dd'),
    total: 0,
    credito: 0,
    debito: 0,
    dinheiro: 0,
    pix: 0,
  });

  useEffect(() => {
    if (config) {
      setMetaInput(Number(config.meta_faturamento_mensal));
      setDiasFuncInput(Number((config as any).dias_funcionamento_mes || 26));
    }
  }, [config]);

  const handleSalvarMeta = () => {
    atualizarConfig({ 
      meta_faturamento_mensal: metaInput,
      dias_funcionamento_mes: diasFuncInput,
    });
  };

  const metaAlterada = metaInput !== metaFaturamentoMensal || diasFuncInput !== diasFuncionamentoMes;

  const handleSalvarFaturamento = () => {
    let totalFinal = novoFaturamento.total;
    if (detalharPagamento) {
      totalFinal = novoFaturamento.credito + novoFaturamento.debito + novoFaturamento.dinheiro + novoFaturamento.pix;
    }
    
    if (editandoId) {
      atualizarFaturamento({
        id: editandoId,
        data: novoFaturamento.data,
        total: totalFinal,
        credito: detalharPagamento ? novoFaturamento.credito : undefined,
        debito: detalharPagamento ? novoFaturamento.debito : undefined,
        dinheiro: detalharPagamento ? novoFaturamento.dinheiro : undefined,
        pix: detalharPagamento ? novoFaturamento.pix : undefined,
      });
      setEditandoId(null);
    } else {
      salvar({
        data: novoFaturamento.data,
        total: totalFinal,
        credito: detalharPagamento ? novoFaturamento.credito : undefined,
        debito: detalharPagamento ? novoFaturamento.debito : undefined,
        dinheiro: detalharPagamento ? novoFaturamento.dinheiro : undefined,
        pix: detalharPagamento ? novoFaturamento.pix : undefined,
      });
    }
    
    setNovoFaturamento({
      data: format(new Date(), 'yyyy-MM-dd'),
      total: 0, credito: 0, debito: 0, dinheiro: 0, pix: 0,
    });
  };

  const handleEditarFaturamento = (fat: any) => {
    setEditandoId(fat.id);
    setNovoFaturamento({
      data: fat.data,
      total: Number(fat.total),
      credito: Number(fat.credito || 0),
      debito: Number(fat.debito || 0),
      dinheiro: Number(fat.dinheiro || 0),
      pix: Number(fat.pix || 0),
    });
    const temDetalhes = fat.credito || fat.debito || fat.dinheiro || fat.pix;
    setDetalharPagamento(!!temDetalhes);
  };

  const cancelarEdicao = () => {
    setEditandoId(null);
    setNovoFaturamento({
      data: format(new Date(), 'yyyy-MM-dd'),
      total: 0, credito: 0, debito: 0, dinheiro: 0, pix: 0,
    });
    setDetalharPagamento(true);
  };

  const percentualMeta = metaFaturamentoMensal > 0 
    ? (totalMes / metaFaturamentoMensal) * 100 : 0;
  
  const faltaParaMeta = Math.max(0, metaFaturamentoMensal - totalMes);
  const diasFuncRestantes = Math.max(1, diasFuncInput - diasLancados);
  const faturamentoDiarioNecessario = faltaParaMeta > 0 ? faltaParaMeta / diasFuncRestantes : 0;

  const metaDiariaIdeal = diasFuncInput > 0 ? metaFaturamentoMensal / diasFuncInput : 0;
  const pontoEquilibrioDiario = diasFuncInput > 0 ? totalCustosFixos / diasFuncInput : 0;

  const custoTotalDiario = diasFuncInput > 0 
    ? (totalCustosFixos + totalCustosVariaveisMensal) / diasFuncInput : 0;

  const dadosGrafico = useMemo(() => {
    return faturamentos.map(f => ({
      dia: format(new Date(f.data + 'T12:00:00'), 'dd'),
      valor: Number(f.total),
      custoTotal: custoTotalDiario,
    }));
  }, [faturamentos, custoTotalDiario]);

  // Relatório automático
  const relatorio = useMemo(() => {
    if (faturamentos.length === 0) return null;
    
    const faturamentoTotal = totalMes;
    const custoFixoMensal = totalCustosFixos;
    const lucroEstimado = faturamentoTotal - custoFixoMensal;
    const margem = faturamentoTotal > 0 ? (lucroEstimado / faturamentoTotal) * 100 : 0;
    const ticketMedio = diasLancados > 0 ? faturamentoTotal / diasLancados : 0;

    // Resumo por forma de pagamento
    const totalCredito = faturamentos.reduce((acc, f) => acc + Number(f.credito || 0), 0);
    const totalDebito = faturamentos.reduce((acc, f) => acc + Number(f.debito || 0), 0);
    const totalPix = faturamentos.reduce((acc, f) => acc + Number(f.pix || 0), 0);
    const totalDinheiro = faturamentos.reduce((acc, f) => acc + Number(f.dinheiro || 0), 0);

    return {
      faturamento: faturamentoTotal,
      custosFixos: custoFixoMensal,
      lucro: lucroEstimado,
      margem,
      ticketMedio,
      diasLancados,
      totalCredito,
      totalDebito,
      totalPix,
      totalDinheiro,
    };
  }, [faturamentos, totalMes, totalCustosFixos, diasLancados]);

  const isLoading = loadingConfig || loadingFaturamento;

  if (isLoading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-28" />)}
        </div>
        <Skeleton className="h-96" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <h1 className="page-header">Metas & Crescimento</h1>

      {/* Meta de Faturamento */}
      <Card className="bg-gradient-to-br from-primary/20 to-primary/5 border-primary/30">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg flex items-center gap-2">
            <Target size={24} className="text-primary" />
            Meta de Faturamento Mensal
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label className="input-label">Meta mensal (R$)</Label>
              <InputMoeda value={metaInput} onChange={setMetaInput} className="bg-background text-xl h-12" />
            </div>
            <div>
              <Label className="input-label">Dias que o negócio funciona/mês</Label>
              <Input type="number" value={diasFuncInput} onChange={(e) => setDiasFuncInput(Number(e.target.value) || 1)} className="bg-background h-12" min={1} max={31} />
            </div>
            <div className="flex items-end">
              {metaAlterada && (
                <Button onClick={handleSalvarMeta} size="lg" className="w-full">
                  <Save size={18} className="mr-2" />
                  Salvar
                </Button>
              )}
            </div>
          </div>
          {metaFaturamentoMensal > 0 && (
            <div className="flex items-center gap-4">
              <div className="h-3 flex-1 bg-muted rounded-full overflow-hidden">
                <div 
                  className={`h-full transition-all ${percentualMeta >= 100 ? 'bg-success' : 'bg-primary'}`}
                  style={{ width: `${Math.min(100, percentualMeta)}%` }}
                />
              </div>
              <span className={`font-bold text-lg ${percentualMeta >= 100 ? 'text-success' : 'text-primary'}`}>
                {formatarPorcentagem(percentualMeta)}
              </span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Cards de Destaque */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="bg-gradient-to-br from-success/20 to-success/5 border-success/30">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-success/20">
                <DollarSign className="text-success" size={24} />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Faturamento Atual</p>
                <p className="text-3xl font-bold text-success">{formatarMoeda(totalMes)}</p>
                <p className="text-xs text-muted-foreground">{diasLancados} dias lançados</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-primary/20 to-primary/5 border-primary/30">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-primary/20">
                <TrendingUp className="text-primary" size={24} />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Projeção Mensal</p>
                <p className="text-3xl font-bold text-primary">{formatarMoeda(projecaoMensal)}</p>
                <p className="text-xs text-muted-foreground">Com base na média diária</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-warning/20 to-warning/5 border-warning/30">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-warning/20">
                <Zap className="text-warning" size={24} />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Média Diária</p>
                <p className="text-3xl font-bold">{formatarMoeda(mediaDiaria)}</p>
                <p className="text-xs text-muted-foreground">Baseado nos dias lançados</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Mensagens de Projeção */}
      {metaFaturamentoMensal > 0 && (
        <Alert className={projecaoMensal >= metaFaturamentoMensal ? 'bg-success/10 border-success/30' : 'bg-warning/10 border-warning/30'}>
          <AlertDescription className="space-y-3">
            <div className="flex items-center gap-2">
              <TrendingUp size={20} className={projecaoMensal >= metaFaturamentoMensal ? 'text-success' : 'text-warning'} />
              <span className="font-semibold text-lg">
                {projecaoMensal >= metaFaturamentoMensal 
                  ? '🎉 Parabéns! Você está no caminho para bater a meta!' 
                  : '📊 Vamos acelerar para bater a meta!'}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div className="p-3 bg-background/50 rounded-lg">
                <p className="text-sm text-muted-foreground">Com o ritmo atual você fechará com</p>
                <p className={`text-xl font-bold ${projecaoMensal >= metaFaturamentoMensal ? 'text-success' : 'text-warning'}`}>
                  {formatarMoeda(projecaoMensal)}
                </p>
              </div>
              {faltaParaMeta > 0 && (
                <div className="p-3 bg-background/50 rounded-lg">
                  <p className="text-sm text-muted-foreground">Para bater a meta, fature</p>
                  <p className="text-xl font-bold text-primary">
                    {formatarMoeda(faturamentoDiarioNecessario)}/dia
                  </p>
                  <p className="text-xs text-muted-foreground">nos próximos {diasFuncRestantes} dias úteis</p>
                </div>
              )}
            </div>
          </AlertDescription>
        </Alert>
      )}

      {/* Lançar Faturamento */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            {editandoId ? <Pencil size={20} /> : <Plus size={20} />}
            {editandoId ? 'Editar Faturamento' : 'Lançar Faturamento do Dia'}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label className="input-label">Data</Label>
              <Input
                type="date"
                value={novoFaturamento.data}
                onChange={(e) => setNovoFaturamento(prev => ({ ...prev, data: e.target.value }))}
                className="bg-background"
              />
            </div>
            {!detalharPagamento && (
              <div>
                <Label className="input-label">Faturamento Total (R$)</Label>
                <InputMoeda
                  value={novoFaturamento.total}
                  onChange={(v) => setNovoFaturamento(prev => ({ ...prev, total: v }))}
                  className="bg-background"
                />
              </div>
            )}
          </div>

          {/* Detalhar por forma de pagamento - visível por padrão */}
          <div className="border rounded-lg p-4 bg-muted/20 space-y-4">
            <div className="flex items-center justify-between">
              <Label className="font-medium text-sm flex items-center gap-2">
                <CreditCard size={16} />
                Detalhar por forma de pagamento
              </Label>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setDetalharPagamento(!detalharPagamento)}
              >
                {detalharPagamento ? 'Usar valor total' : 'Detalhar'}
              </Button>
            </div>
            
            {detalharPagamento && (
              <>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div>
                    <Label className="input-label flex items-center gap-2">
                      <CreditCard size={14} /> Crédito
                    </Label>
                    <InputMoeda
                      value={novoFaturamento.credito}
                      onChange={(v) => setNovoFaturamento(prev => ({ ...prev, credito: v }))}
                      className="bg-background"
                    />
                  </div>
                  <div>
                    <Label className="input-label flex items-center gap-2">
                      <CreditCard size={14} /> Débito
                    </Label>
                    <InputMoeda
                      value={novoFaturamento.debito}
                      onChange={(v) => setNovoFaturamento(prev => ({ ...prev, debito: v }))}
                      className="bg-background"
                    />
                  </div>
                  <div>
                    <Label className="input-label flex items-center gap-2">
                      <Smartphone size={14} /> PIX
                    </Label>
                    <InputMoeda
                      value={novoFaturamento.pix}
                      onChange={(v) => setNovoFaturamento(prev => ({ ...prev, pix: v }))}
                      className="bg-background"
                    />
                  </div>
                  <div>
                    <Label className="input-label flex items-center gap-2">
                      <Banknote size={14} /> Dinheiro
                    </Label>
                    <InputMoeda
                      value={novoFaturamento.dinheiro}
                      onChange={(v) => setNovoFaturamento(prev => ({ ...prev, dinheiro: v }))}
                      className="bg-background"
                    />
                  </div>
                </div>
                <p className="text-sm text-muted-foreground">
                  Total: {formatarMoeda(novoFaturamento.credito + novoFaturamento.debito + novoFaturamento.dinheiro + novoFaturamento.pix)}
                </p>
              </>
            )}
          </div>

          <div className="flex gap-2">
            <Button onClick={handleSalvarFaturamento}>
              <Save size={16} className="mr-2" />
              {editandoId ? 'Atualizar' : 'Salvar Faturamento'}
            </Button>
            {editandoId && (
              <Button variant="outline" onClick={cancelarEdicao}>Cancelar</Button>
            )}
          </div>
        </CardContent>
      </Card>

      {dadosGrafico.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Faturamento Diário x Custos (Ponto de Equilíbrio)</CardTitle>
            <CardDescription>
              {format(new Date(), 'MMMM yyyy', { locale: ptBR })} — Comparação entre receita e custos diários
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={dadosGrafico}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="dia" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickFormatter={(value) => `R$${value}`} width={70} />
                  <Tooltip 
                    formatter={(value: number, name: string) => {
                      const labels: Record<string, string> = {
                        valor: 'Faturamento',
                        custoTotal: 'Custo Total Diário',
                      };
                      return [formatarMoeda(value), labels[name] || name];
                    }}
                    labelFormatter={(label) => `Dia ${label}`}
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px',
                    }}
                  />
                  {metaDiariaIdeal > 0 && (
                    <ReferenceLine 
                      y={metaDiariaIdeal} 
                      stroke="hsl(var(--primary))" 
                      strokeDasharray="5 5" 
                      label={{ value: `Meta ${formatarMoeda(metaDiariaIdeal)}`, position: 'insideTopRight', fontSize: 10, fill: 'hsl(var(--primary))' }} 
                    />
                  )}
                  {pontoEquilibrioDiario > 0 && (
                    <ReferenceLine 
                      y={pontoEquilibrioDiario} 
                      stroke="hsl(var(--destructive))" 
                      strokeDasharray="3 3" 
                      label={{ value: `Custos Fixos ${formatarMoeda(pontoEquilibrioDiario)}`, position: 'insideBottomRight', fontSize: 10, fill: 'hsl(var(--destructive))' }} 
                    />
                  )}
                  <Line 
                    type="monotone" 
                    dataKey="valor" 
                    name="valor"
                    stroke="hsl(var(--success))" 
                    strokeWidth={2} 
                    dot={{ fill: 'hsl(var(--success))', r: 4 }} 
                  />
                  <Line 
                    type="monotone" 
                    dataKey="custoTotal" 
                    name="custoTotal"
                    stroke="hsl(var(--warning))" 
                    strokeWidth={2} 
                    strokeDasharray="6 3"
                    dot={false} 
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* Legenda manual clara */}
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-muted-foreground">
              <div className="flex items-center gap-2">
                <div className="w-5 h-0.5 rounded bg-success" />
                <span>Faturamento Diário ({formatarMoeda(mediaDiaria)} média)</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-5 h-0.5 rounded bg-warning" style={{ borderTop: '2px dashed hsl(var(--warning))' }} />
                <span>Custo Total Diário — fixo + variável ({formatarMoeda(custoTotalDiario)})</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-5 h-0.5 rounded bg-destructive" style={{ borderTop: '2px dashed hsl(var(--destructive))' }} />
                <span>Ponto de Equilíbrio — apenas custos fixos ({formatarMoeda(pontoEquilibrioDiario)})</span>
              </div>
              {metaDiariaIdeal > 0 && (
                <div className="flex items-center gap-2">
                  <div className="w-5 h-0.5 rounded bg-primary" style={{ borderTop: '2px dashed hsl(var(--primary))' }} />
                  <span>Meta Diária ({formatarMoeda(metaDiariaIdeal)})</span>
                </div>
              )}
            </div>

            {/* Texto educativo */}
            <div className="p-3 bg-muted/30 rounded-lg text-xs text-muted-foreground space-y-1">
              <p className="font-medium text-foreground text-sm">💡 Como interpretar o gráfico</p>
              <p>• A <strong className="text-success">linha verde</strong> mostra quanto você faturou em cada dia.</p>
              <p>• A <strong className="text-warning">linha laranja tracejada</strong> representa o custo total diário (custos fixos diluídos + custos variáveis como ingredientes e embalagens). Quando o faturamento está acima dessa linha, existe lucro real.</p>
              <p>• A <strong className="text-destructive">linha vermelha tracejada</strong> é o ponto de equilíbrio considerando apenas os custos fixos. Abaixo dela, o negócio não cobre nem as despesas fixas.</p>
              <p>• Quanto maior a distância entre a linha verde e a laranja, maior o lucro do dia.</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Relatórios */}
      {relatorio && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <BarChart3 size={20} />
              Relatórios
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Accordion type="single" collapsible>
              <AccordionItem value={format(new Date(), 'yyyy-MM')}>
                <AccordionTrigger className="hover:no-underline">
                  <div className="flex items-center gap-3">
                    <span className="font-medium capitalize">
                      {format(new Date(), 'MMMM yyyy', { locale: ptBR })}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {formatarMoeda(relatorio.faturamento)}
                    </span>
                  </div>
                </AccordionTrigger>
                <AccordionContent>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-6">
                    <div className="p-4 bg-success/10 rounded-lg">
                      <p className="text-xs text-muted-foreground">Faturamento</p>
                      <p className="text-xl font-bold text-success">{formatarMoeda(relatorio.faturamento)}</p>
                    </div>
                    <div className="p-4 bg-destructive/10 rounded-lg">
                      <p className="text-xs text-muted-foreground">Custos Fixos</p>
                      <p className="text-xl font-bold text-destructive">{formatarMoeda(relatorio.custosFixos)}</p>
                    </div>
                    <div className={`p-4 rounded-lg ${relatorio.lucro >= 0 ? 'bg-success/10' : 'bg-destructive/10'}`}>
                      <p className="text-xs text-muted-foreground">{relatorio.lucro >= 0 ? 'Lucro Estimado' : 'Prejuízo Estimado'}</p>
                      <p className={`text-xl font-bold ${relatorio.lucro >= 0 ? 'text-success' : 'text-destructive'}`}>
                        {formatarMoeda(relatorio.lucro)}
                      </p>
                    </div>
                    <div className="p-4 bg-muted rounded-lg">
                      <p className="text-xs text-muted-foreground">Margem</p>
                      <p className="text-xl font-bold">{formatarPorcentagem(relatorio.margem)}</p>
                    </div>
                    <div className="p-4 bg-muted rounded-lg">
                      <p className="text-xs text-muted-foreground">Ticket Médio Diário</p>
                      <p className="text-xl font-bold">{formatarMoeda(relatorio.ticketMedio)}</p>
                    </div>
                    <div className="p-4 bg-muted rounded-lg">
                      <p className="text-xs text-muted-foreground">Dias Lançados</p>
                      <p className="text-xl font-bold">{relatorio.diasLancados}</p>
                    </div>
                  </div>
                  {/* Resumo por forma de pagamento */}
                  {(relatorio.totalCredito > 0 || relatorio.totalDebito > 0 || relatorio.totalPix > 0 || relatorio.totalDinheiro > 0) && (
                    <div className="border-t pt-4">
                      <p className="text-sm font-medium mb-3">Resumo por forma de pagamento</p>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                        {relatorio.totalCredito > 0 && (
                          <div className="p-3 bg-muted/50 rounded-lg">
                            <p className="text-xs text-muted-foreground">Crédito</p>
                            <p className="font-semibold">{formatarMoeda(relatorio.totalCredito)}</p>
                          </div>
                        )}
                        {relatorio.totalDebito > 0 && (
                          <div className="p-3 bg-muted/50 rounded-lg">
                            <p className="text-xs text-muted-foreground">Débito</p>
                            <p className="font-semibold">{formatarMoeda(relatorio.totalDebito)}</p>
                          </div>
                        )}
                        {relatorio.totalPix > 0 && (
                          <div className="p-3 bg-muted/50 rounded-lg">
                            <p className="text-xs text-muted-foreground">PIX</p>
                            <p className="font-semibold">{formatarMoeda(relatorio.totalPix)}</p>
                          </div>
                        )}
                        {relatorio.totalDinheiro > 0 && (
                          <div className="p-3 bg-muted/50 rounded-lg">
                            <p className="text-xs text-muted-foreground">Dinheiro</p>
                            <p className="font-semibold">{formatarMoeda(relatorio.totalDinheiro)}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                  <p className="text-xs text-muted-foreground mt-4">
                    💡 Este relatório é gerado automaticamente com base nos lançamentos diários e custos fixos cadastrados.
                  </p>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </CardContent>
        </Card>
      )}

      {/* Lançamentos - Fechados por padrão */}
      {faturamentos.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg flex items-center gap-2">
                <FileText size={20} />
                Lançamentos — {format(new Date(), 'MMMM yyyy', { locale: ptBR })}
              </CardTitle>
              <div className="text-sm text-muted-foreground">
                {diasLancados} dias lançados · Total {formatarMoeda(totalMes)}
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {!lancamentosAbertos ? (
              <Button variant="outline" onClick={() => setLancamentosAbertos(true)} className="w-full">
                <ChevronDown size={16} className="mr-2" />
                Ver lançamentos do mês
              </Button>
            ) : (
              <div className="space-y-3">
                <Button variant="ghost" size="sm" onClick={() => setLancamentosAbertos(false)} className="mb-2">
                  <ChevronUp size={16} className="mr-2" />
                  Fechar lançamentos
                </Button>
                {faturamentos.slice().reverse().map((fat) => (
                  <div key={fat.id} className="flex items-center justify-between p-3 bg-muted/30 rounded-lg">
                    <div className="flex-1">
                      <p className="font-medium">
                        {format(new Date(fat.data + 'T12:00:00'), 'dd/MM/yyyy', { locale: ptBR })}
                      </p>
                      {(fat.credito || fat.debito || fat.dinheiro || fat.pix) && (
                        <p className="text-xs text-muted-foreground">
                          {fat.credito ? `Crédito: ${formatarMoeda(Number(fat.credito))}` : ''} 
                          {fat.debito ? ` | Débito: ${formatarMoeda(Number(fat.debito))}` : ''}
                          {fat.pix ? ` | PIX: ${formatarMoeda(Number(fat.pix))}` : ''}
                          {fat.dinheiro ? ` | Dinheiro: ${formatarMoeda(Number(fat.dinheiro))}` : ''}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-success">{formatarMoeda(Number(fat.total))}</span>
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleEditarFaturamento(fat)}>
                        <Pencil size={14} />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => remover(fat.id)}>
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
