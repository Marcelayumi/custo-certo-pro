import { useState, useMemo } from 'react';
import { Target, TrendingUp, Calendar, DollarSign, CreditCard, Banknote, ChevronDown, ChevronUp, Save, Plus, Trash2 } from 'lucide-react';
import { useConfiguracoesNegocio } from '@/hooks/useConfiguracoesNegocio';
import { useFaturamento } from '@/hooks/useFaturamento';
import { useConfiguracoes } from '@/hooks/useCustos';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { InputMoeda } from '@/components/ui/InputMoeda';
import { formatarMoeda, formatarPorcentagem } from '@/lib/formatters';
import { Skeleton } from '@/components/ui/skeleton';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';

export default function MetasCrescimento() {
  const { 
    config, 
    isLoading: loadingConfig, 
    atualizar: atualizarConfig, 
    metaFaturamentoMensal, 
    custoHoraTrabalho,
    volumeMensalEstimado,
  } = useConfiguracoesNegocio();
  const { vendasMensais } = useConfiguracoes();
  
  const { 
    faturamentos, 
    isLoading: loadingFaturamento, 
    salvar, 
    totalMes, 
    diasLancados, 
    mediaDiaria, 
    projecaoMensal,
    diasRestantes,
  } = useFaturamento();

  const [metaInput, setMetaInput] = useState<number>(metaFaturamentoMensal);
  const [custoHoraInput, setCustoHoraInput] = useState<number>(custoHoraTrabalho);
  const [detalharPagamento, setDetalharPagamento] = useState(false);
  
  const [novoFaturamento, setNovoFaturamento] = useState({
    data: format(new Date(), 'yyyy-MM-dd'),
    total: 0,
    credito: 0,
    debito: 0,
    dinheiro: 0,
  });

  // Atualizar inputs quando config carregar
  useState(() => {
    if (config) {
      setMetaInput(Number(config.meta_faturamento_mensal));
      setCustoHoraInput(Number(config.custo_hora_trabalho));
    }
  });

  const handleSalvarMeta = () => {
    atualizarConfig({ meta_faturamento_mensal: metaInput });
  };

  const handleSalvarCustoHora = () => {
    atualizarConfig({ custo_hora_trabalho: custoHoraInput });
  };

  const handleSalvarFaturamento = () => {
    // Se detalhar, somar os valores
    let totalFinal = novoFaturamento.total;
    if (detalharPagamento) {
      totalFinal = novoFaturamento.credito + novoFaturamento.debito + novoFaturamento.dinheiro;
    }
    
    salvar({
      data: novoFaturamento.data,
      total: totalFinal,
      credito: detalharPagamento ? novoFaturamento.credito : undefined,
      debito: detalharPagamento ? novoFaturamento.debito : undefined,
      dinheiro: detalharPagamento ? novoFaturamento.dinheiro : undefined,
    });
    
    // Limpar form
    setNovoFaturamento({
      data: format(new Date(), 'yyyy-MM-dd'),
      total: 0,
      credito: 0,
      debito: 0,
      dinheiro: 0,
    });
  };

  // Cálculos de projeção
  const percentualMeta = metaFaturamentoMensal > 0 
    ? (totalMes / metaFaturamentoMensal) * 100 
    : 0;
  
  const faltaParaMeta = Math.max(0, metaFaturamentoMensal - totalMes);
  const faturamentoDiarioNecessario = diasRestantes > 0 
    ? faltaParaMeta / diasRestantes 
    : 0;

  const ticketMedioNecessario = volumeMensalEstimado > 0 
    ? metaFaturamentoMensal / volumeMensalEstimado 
    : 0;

  // Dados para o gráfico
  const dadosGrafico = useMemo(() => {
    return faturamentos.map(f => ({
      dia: format(new Date(f.data + 'T12:00:00'), 'dd'),
      valor: Number(f.total),
    }));
  }, [faturamentos]);

  const metaDiariaIdeal = metaFaturamentoMensal / 30;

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

      {/* Configurações */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Target size={20} className="text-primary" />
              Meta de Faturamento
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label className="input-label">Meta Mensal (R$)</Label>
              <div className="flex gap-2">
                <InputMoeda
                  value={metaInput}
                  onChange={setMetaInput}
                  className="bg-background"
                />
                <Button variant="outline" onClick={handleSalvarMeta}>
                  <Save size={16} />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <DollarSign size={20} className="text-warning" />
              Custo da Mão de Obra
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label className="input-label">Custo da Hora (R$/hora)</Label>
              <div className="flex gap-2">
                <InputMoeda
                  value={custoHoraInput}
                  onChange={setCustoHoraInput}
                  className="bg-background"
                />
                <Button variant="outline" onClick={handleSalvarCustoHora}>
                  <Save size={16} />
                </Button>
              </div>
              {custoHoraInput > 0 && (
                <p className="text-xs text-muted-foreground mt-2">
                  = {formatarMoeda(custoHoraInput / 60)}/minuto
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Cards de Resumo */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-success/10">
                <DollarSign className="text-success" size={20} />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Faturamento do Mês</p>
                <p className="text-2xl font-bold">{formatarMoeda(totalMes)}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Target className="text-primary" size={20} />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Meta Atingida</p>
                <p className="text-2xl font-bold">{formatarPorcentagem(percentualMeta)}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-warning/10">
                <TrendingUp className="text-warning" size={20} />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Média Diária</p>
                <p className="text-2xl font-bold">{formatarMoeda(mediaDiaria)}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-muted">
                <Calendar className="text-muted-foreground" size={20} />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Projeção Mensal</p>
                <p className="text-2xl font-bold">{formatarMoeda(projecaoMensal)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Mensagens de Projeção */}
      {metaFaturamentoMensal > 0 && (
        <Card className="bg-muted/30">
          <CardContent className="py-4 space-y-2">
            <p className="text-sm">
              📊 <strong>Com o ritmo atual</strong>, você fechará o mês com aproximadamente{' '}
              <span className={projecaoMensal >= metaFaturamentoMensal ? 'text-success font-semibold' : 'text-warning font-semibold'}>
                {formatarMoeda(projecaoMensal)}
              </span>
            </p>
            {faltaParaMeta > 0 && diasRestantes > 0 && (
              <p className="text-sm">
                🎯 <strong>Para atingir a meta</strong>, você precisa faturar{' '}
                <span className="text-primary font-semibold">{formatarMoeda(faturamentoDiarioNecessario)}/dia</span>{' '}
                nos próximos {diasRestantes} dias.
              </p>
            )}
            {ticketMedioNecessario > 0 && (
              <p className="text-sm">
                💰 <strong>Ticket médio necessário</strong>:{' '}
                <span className="text-primary font-semibold">{formatarMoeda(ticketMedioNecessario)}</span>{' '}
                por venda (baseado em {vendasMensais} vendas/mês)
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Lançar Faturamento */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Plus size={20} />
            Lançar Faturamento do Dia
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

          <Collapsible open={detalharPagamento} onOpenChange={setDetalharPagamento}>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm" className="text-muted-foreground">
                {detalharPagamento ? <ChevronUp size={16} className="mr-2" /> : <ChevronDown size={16} className="mr-2" />}
                Detalhar por forma de pagamento (opcional)
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="pt-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <Label className="input-label flex items-center gap-2">
                    <CreditCard size={14} />
                    Crédito
                  </Label>
                  <InputMoeda
                    value={novoFaturamento.credito}
                    onChange={(v) => setNovoFaturamento(prev => ({ ...prev, credito: v }))}
                    className="bg-background"
                  />
                </div>
                <div>
                  <Label className="input-label flex items-center gap-2">
                    <CreditCard size={14} />
                    Débito
                  </Label>
                  <InputMoeda
                    value={novoFaturamento.debito}
                    onChange={(v) => setNovoFaturamento(prev => ({ ...prev, debito: v }))}
                    className="bg-background"
                  />
                </div>
                <div>
                  <Label className="input-label flex items-center gap-2">
                    <Banknote size={14} />
                    Dinheiro
                  </Label>
                  <InputMoeda
                    value={novoFaturamento.dinheiro}
                    onChange={(v) => setNovoFaturamento(prev => ({ ...prev, dinheiro: v }))}
                    className="bg-background"
                  />
                </div>
              </div>
              {detalharPagamento && (
                <p className="text-sm text-muted-foreground mt-2">
                  Total: {formatarMoeda(novoFaturamento.credito + novoFaturamento.debito + novoFaturamento.dinheiro)}
                </p>
              )}
            </CollapsibleContent>
          </Collapsible>

          <Button onClick={handleSalvarFaturamento}>
            <Save size={16} className="mr-2" />
            Salvar Faturamento
          </Button>
        </CardContent>
      </Card>

      {/* Gráfico de Vendas */}
      {dadosGrafico.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Vendas Diárias - {format(new Date(), 'MMMM yyyy', { locale: ptBR })}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={dadosGrafico}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis 
                    dataKey="dia" 
                    stroke="hsl(var(--muted-foreground))"
                    fontSize={12}
                  />
                  <YAxis 
                    stroke="hsl(var(--muted-foreground))"
                    fontSize={12}
                    tickFormatter={(value) => `R$${value}`}
                  />
                  <Tooltip 
                    formatter={(value: number) => [formatarMoeda(value), 'Faturamento']}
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
                      label={{ value: 'Meta diária', position: 'right', fontSize: 10 }}
                    />
                  )}
                  <Line 
                    type="monotone" 
                    dataKey="valor" 
                    stroke="hsl(var(--success))" 
                    strokeWidth={2}
                    dot={{ fill: 'hsl(var(--success))' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Histórico do Mês */}
      {faturamentos.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Histórico do Mês</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {faturamentos.slice().reverse().map((fat) => (
                <div key={fat.id} className="flex items-center justify-between p-3 bg-muted/30 rounded-lg">
                  <div>
                    <p className="font-medium">
                      {format(new Date(fat.data + 'T12:00:00'), 'dd/MM/yyyy', { locale: ptBR })}
                    </p>
                    {(fat.credito || fat.debito || fat.dinheiro) && (
                      <p className="text-xs text-muted-foreground">
                        Crédito: {formatarMoeda(Number(fat.credito || 0))} | 
                        Débito: {formatarMoeda(Number(fat.debito || 0))} | 
                        Dinheiro: {formatarMoeda(Number(fat.dinheiro || 0))}
                      </p>
                    )}
                  </div>
                  <span className="font-semibold text-success">{formatarMoeda(Number(fat.total))}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
