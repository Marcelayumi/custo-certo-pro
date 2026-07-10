import { useState, useMemo, useEffect } from 'react';
import { toast } from 'sonner';
import { Target, TrendingUp, Calendar, DollarSign, CreditCard, Banknote, ChevronDown, ChevronUp, Save, Plus, Trash2, Zap, Clock, Pencil, Smartphone, FileText, BarChart3 } from 'lucide-react';
import { MonthSelector } from '@/components/ui/MonthSelector';
import { useConfiguracoesNegocio } from '@/hooks/useConfiguracoesNegocio';
import { useFaturamento } from '@/hooks/useFaturamento';
import { useCustosFixos } from '@/hooks/useCustos';
import { useCustosVariaveisMes } from '@/hooks/useCustosVariaveisMes';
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
import { Alert, AlertDescription } from '@/components/ui/alert';
import { GraficoEvolucaoFaturamento } from '@/components/faturamento/GraficoEvolucaoFaturamento';
import {
  AVISO_PROJECAO_PRELIMINAR,
  ROTULO_MEDIA_DIA_UTIL,
  SUBTITULO_MEDIA_DIA_UTIL,
  SUBTITULO_PROJECAO_MENSAL,
  exibirAvisoProjecaoPreliminar,
  textoDiasFuncionamentoDecorridos,
} from '@/lib/faturamento/projecaoFaturamentoUi';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { calcularMetaDiaria } from '@/lib/faturamento/metaDiaria';

const badgeSemantico = {
  positive: 'bg-positive-surface text-positive-surface-foreground border-positive-surface-foreground/30',
  attention: 'bg-attention-surface text-attention-surface-foreground border-attention-surface-foreground/30',
  neutral: 'bg-neutral-surface text-neutral-surface-foreground border-neutral-surface-foreground/30',
  critical: 'bg-critical-surface text-critical-surface-foreground border-critical-surface-foreground/30',
} as const;

function corBarraProgresso(percentual: number): string {
  if (percentual >= 100) return 'bg-positive-surface-foreground';
  if (percentual < 40) return 'bg-attention-surface-foreground';
  return 'bg-neutral-surface-foreground';
}

function rotuloDiasRegistrados(dias: number): string {
  if (dias === 0) return '0 dias registrados';
  if (dias === 1) return '1 dia registrado';
  return `${dias} dias registrados`;
}

export default function MetasCrescimento() {
  const [mesReferencia, setMesReferencia] = useState(new Date());
  const { 
    isLoading: loadingConfig, 
    atualizar: atualizarConfig, 
    metaFaturamentoMensal, 
    diasFuncionamentoMes,
  } = useConfiguracoesNegocio();
  const { totalCustosFixos } = useCustosFixos();
  const { totalCustosVariaveisMes } = useCustosVariaveisMes(mesReferencia);

  const [metaInput, setMetaInput] = useState<number>(0);
  const [diasFuncInput, setDiasFuncInput] = useState<string>('');
  const diasFuncNum = diasFuncInput.trim() === '' ? 0 : Number(diasFuncInput);
  const diasFuncEfetivo = diasFuncNum > 0 ? diasFuncNum : diasFuncionamentoMes;
  
  const { 
    faturamentos, 
    isLoading: _loadingFaturamento, 
    carregandoMes,
    mesSincronizado,
    salvar, 
    remover,
    atualizar: atualizarFaturamento,
    totalMes, 
    diasLancados, 
    mediaDiaria,
    projecaoMensal,
    diasUteisDecorridos,
    diasUteisRestantes,
    diasRestantes,
  } = useFaturamento(mesReferencia, diasFuncEfetivo);

  const [detalharPagamento, setDetalharPagamento] = useState(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [lancamentosAbertos, setLancamentosAbertos] = useState(false);
  const [filtroDataInicio, setFiltroDataInicio] = useState('');
  const [filtroDataFim, setFiltroDataFim] = useState('');
  const [faturamentoExcluir, setFaturamentoExcluir] = useState<{ id: string; data: string; total: number } | null>(null);
  
  const [novoFaturamento, setNovoFaturamento] = useState({
    data: format(new Date(), 'yyyy-MM-dd'),
    total: 0,
    credito: 0,
    debito: 0,
    dinheiro: 0,
    pix: 0,
  });

  useEffect(() => {
    setMetaInput(metaFaturamentoMensal);
    if (metaFaturamentoMensal > 0 && diasFuncionamentoMes > 0) {
      setDiasFuncInput(String(diasFuncionamentoMes));
    } else if (metaFaturamentoMensal === 0) {
      setDiasFuncInput('');
    }
  }, [metaFaturamentoMensal, diasFuncionamentoMes]);

  useEffect(() => {
    setFiltroDataInicio('');
    setFiltroDataFim('');
    setLancamentosAbertos(false);
  }, [mesReferencia]);

  const handleSalvarMeta = () => {
    if (diasFuncNum < 1 || diasFuncNum > 31) {
      toast.error('Informe quantos dias seu negócio funciona no mês (entre 1 e 31).');
      return;
    }
    atualizarConfig({ 
      meta_faturamento_mensal: metaInput,
      dias_funcionamento_mes: diasFuncNum,
    });
  };

  const metaAlterada = metaInput !== metaFaturamentoMensal || diasFuncNum !== diasFuncionamentoMes;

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
    setDetalharPagamento(false);
  };

  const percentualMeta = metaFaturamentoMensal > 0 
    ? (totalMes / metaFaturamentoMensal) * 100 : 0;
  const mesSemLancamentos = mesSincronizado && diasLancados === 0;
  const projecaoPreliminar = exibirAvisoProjecaoPreliminar(mesReferencia, diasUteisDecorridos);
  
  const faltaParaMeta = Math.max(0, metaFaturamentoMensal - totalMes);

  const resultadoMetaDiaria = useMemo(
    () =>
      calcularMetaDiaria({
        metaMensal: metaFaturamentoMensal,
        diasFuncionamento: diasFuncEfetivo,
        faturamentoRealizado: totalMes,
        diasUteisDecorridos,
        diasUteisRestantes,
        mediaDiaria,
        mesReferencia,
      }),
    [
      metaFaturamentoMensal,
      diasFuncEfetivo,
      totalMes,
      diasUteisDecorridos,
      diasUteisRestantes,
      mediaDiaria,
      mesReferencia,
    ],
  );

  const faturamentoDiarioNecessario = resultadoMetaDiaria.metaDiariaNecessaria;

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

  const isLoadingInicial = loadingConfig;

  if (isLoadingInicial) {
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
      <div className="flex items-center justify-between flex-wrap gap-4">
        <h1 className="page-header">Metas & Crescimento</h1>
        <MonthSelector
          mesReferencia={mesReferencia}
          onChange={setMesReferencia}
          detalhe={carregandoMes ? 'Carregando...' : rotuloDiasRegistrados(diasLancados)}
        />
      </div>

      {/* Meta de Faturamento */}
      <Card className={`border ${badgeSemantico.neutral}`}>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg flex items-center gap-2">
            <Target size={24} className="text-muted-foreground" />
            Meta de Faturamento Mensal
          </CardTitle>
          <CardDescription className="text-sm text-muted-foreground">
            Defina sua meta de faturamento para que o CustoCerto acompanhe sua evolução e mostre quanto falta para atingir seu objetivo.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label className="input-label">Meta mensal (R$)</Label>
              <InputMoeda value={metaInput} onChange={setMetaInput} className="bg-background text-xl h-12" />
            </div>
            <div>
              <Label className="input-label">Quantos dias seu negócio funciona no mês</Label>
              <Input
                type="number"
                value={diasFuncInput}
                onChange={(e) => setDiasFuncInput(e.target.value)}
                placeholder="Ex.: 26"
                className="bg-background h-12"
                min={1}
                max={31}
              />
              <p className="text-xs text-muted-foreground mt-1.5">
                Utilizamos essa informação para calcular quanto seu negócio precisa faturar por dia para atingir sua meta mensal.
              </p>
            </div>
            <div className="flex flex-col">
              <Label className="input-label opacity-0 select-none hidden md:block" aria-hidden="true">
                &nbsp;
              </Label>
              {metaAlterada && (
                <Button onClick={handleSalvarMeta} size="lg" className="w-full h-12">
                  <Save size={18} className="mr-2" />
                  Salvar
                </Button>
              )}
            </div>
          </div>
          {metaFaturamentoMensal > 0 && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm text-muted-foreground">
                  Você já alcançou{' '}
                  <span className="font-semibold text-foreground">{formatarPorcentagem(percentualMeta)}</span> da meta
                </p>
                {faltaParaMeta > 0 && (
                  <span className="text-xs text-muted-foreground">· Faltam {formatarMoeda(faltaParaMeta)}</span>
                )}
                {percentualMeta >= 100 && (
                  <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${badgeSemantico.positive}`}>
                    Meta atingida!
                  </span>
                )}
                {!mesSemLancamentos && percentualMeta > 0 && percentualMeta < 100 && projecaoMensal >= metaFaturamentoMensal && (
                  <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${badgeSemantico.positive}`}>
                    No ritmo certo
                  </span>
                )}
                {!mesSemLancamentos && percentualMeta > 0 && percentualMeta < 100 && projecaoMensal < metaFaturamentoMensal && (
                  <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${badgeSemantico.attention}`}>
                    Abaixo do ritmo
                  </span>
                )}
              </div>
              <div className="flex items-center gap-4">
                <div className="h-3 flex-1 bg-muted rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all ${corBarraProgresso(percentualMeta)}`}
                    style={{ width: `${Math.min(100, percentualMeta)}%` }}
                  />
                </div>
                <span className="font-bold text-lg shrink-0 text-foreground">
                  {formatarPorcentagem(percentualMeta)}
                </span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Cards de Destaque */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {carregandoMes ? (
          [1, 2, 3].map((item) => <Skeleton key={item} className="h-28" />)
        ) : (
          <>
        <Card className={`border ${badgeSemantico.neutral}`}>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className={`p-3 rounded-xl border ${badgeSemantico.neutral}`}>
                <DollarSign className="text-muted-foreground" size={24} />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Faturamento Atual</p>
                <p className="text-3xl font-bold text-foreground">{formatarMoeda(totalMes)}</p>
                <p className="text-xs text-muted-foreground">Acumulado neste mês</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className={`border ${badgeSemantico.neutral}`}>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className={`p-3 rounded-xl border ${badgeSemantico.neutral}`}>
                <TrendingUp className="text-muted-foreground" size={24} />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Projeção Mensal</p>
                <p className="text-3xl font-bold text-foreground">{formatarMoeda(projecaoMensal)}</p>
                <p className="text-xs text-muted-foreground">{SUBTITULO_PROJECAO_MENSAL}</p>
                {projecaoPreliminar && (
                  <p className="text-xs text-attention-surface-foreground mt-1">{AVISO_PROJECAO_PRELIMINAR}</p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className={`border ${badgeSemantico.neutral}`}>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className={`p-3 rounded-xl border ${badgeSemantico.neutral}`}>
                <Zap className="text-muted-foreground" size={24} />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">{ROTULO_MEDIA_DIA_UTIL}</p>
                <p className="text-3xl font-bold text-foreground">{formatarMoeda(mediaDiaria)}</p>
                <p className="text-xs text-muted-foreground">{SUBTITULO_MEDIA_DIA_UTIL}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  {textoDiasFuncionamentoDecorridos(diasUteisDecorridos, diasFuncEfetivo)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
          </>
        )}
      </div>

      {/* Insights */}
      {mesSemLancamentos && !carregandoMes && (
        <Alert className={`${badgeSemantico.attention} border`}>
          <AlertDescription className="text-sm leading-relaxed">
            Nenhum faturamento foi registrado neste mês.
            {' '}Comece registrando o faturamento do primeiro dia para acompanhar sua evolução.
          </AlertDescription>
        </Alert>
      )}

      {metaFaturamentoMensal > 0 && !mesSemLancamentos && !carregandoMes && (
        <Alert className={projecaoMensal >= metaFaturamentoMensal ? badgeSemantico.positive : badgeSemantico.attention}>
          <AlertDescription className="space-y-3">
            <div className="flex items-center gap-2">
              <TrendingUp size={20} />
              <span className="font-semibold text-lg">
                {projecaoMensal >= metaFaturamentoMensal 
                  ? 'Parabéns! Você está no caminho para bater a meta!' 
                  : 'Vamos acelerar para bater a meta!'}
              </span>
            </div>
            {projecaoMensal >= metaFaturamentoMensal ? (
              <p className="text-sm text-muted-foreground">
                No ritmo atual você deve fechar o mês com <strong>{formatarMoeda(projecaoMensal)}</strong>. Siga assim!
              </p>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">
                  No ritmo de hoje, o mês fecharia com <strong>{formatarMoeda(projecaoMensal)}</strong>, abaixo da sua meta. Para alcançá-la, veja o que fazer:
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                  {faltaParaMeta > 0 && (
                    <div className={`p-3 rounded-lg border ${badgeSemantico.neutral}`}>
                      <p className="text-sm text-muted-foreground">Fature em média</p>
                      <p className="text-xl font-bold text-foreground">
                        {formatarMoeda(faturamentoDiarioNecessario)}/dia
                      </p>
                      <p className="text-xs text-muted-foreground">nos próximos {diasFuncRestantes} dias ({formatarMoeda(faltaParaMeta)} faltam para a meta)</p>
                    </div>
                  )}
                </div>
              </>
            )}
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
          <CardDescription className="text-sm">
            Registre quanto entrou hoje para acompanhar sua meta mensal.
          </CardDescription>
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
                <Label className="input-label">Valor total do dia</Label>
                <InputMoeda
                  value={novoFaturamento.total}
                  onChange={(v) => setNovoFaturamento(prev => ({ ...prev, total: v }))}
                  className="bg-background"
                />
              </div>
            )}
          </div>

          {!detalharPagamento ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="text-muted-foreground"
              onClick={() => setDetalharPagamento(true)}
            >
              <CreditCard size={16} className="mr-2" />
              Detalhar por forma de pagamento
            </Button>
          ) : (
            <div className="border rounded-lg p-4 bg-muted/20 space-y-4">
              <Label className="font-medium text-sm flex items-center gap-2">
                <CreditCard size={16} />
                Detalhar por forma de pagamento
              </Label>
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
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setDetalharPagamento(false)}
              >
                <Banknote size={16} className="mr-2" />
                Usar valor total do dia
              </Button>
            </div>
          )}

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

      <GraficoEvolucaoFaturamento faturamentos={faturamentos} mediaDiaria={mediaDiaria} />

      {/* Relatórios foram movidos para o Dashboard */}

      {/* Lançamentos — sempre exibir o card; estados vazios amigáveis */}
      {(() => {
        const fatFiltrados = faturamentos.filter(f => {
          if (filtroDataInicio && f.data < filtroDataInicio) return false;
          if (filtroDataFim && f.data > filtroDataFim) return false;
          return true;
        });
        const totalFiltrado = fatFiltrados.reduce((acc, f) => acc + Number(f.total), 0);
        const temFiltro = filtroDataInicio || filtroDataFim;
        const nenhumNoMes = faturamentos.length === 0;
        const nenhumNoPeriodo = fatFiltrados.length === 0 && temFiltro;

        return (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <CardTitle className="text-lg flex items-center gap-2">
                  <FileText size={20} />
                  Lançamentos — {format(mesReferencia, 'MMMM yyyy', { locale: ptBR })}
                </CardTitle>
                {!nenhumNoMes && (
                  <div className="text-sm text-muted-foreground">
                    {fatFiltrados.length} dias {temFiltro ? 'no período' : 'lançados'} · Total {formatarMoeda(totalFiltrado)}
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Filtro por período — refinam os lançamentos dentro do mês selecionado no topo */}
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground">Refine os lançamentos do mês por período:</p>
                <div className="flex flex-wrap items-end gap-3 p-3 bg-muted/30 rounded-lg">
                  <div>
                    <Label className="input-label text-xs">Data início</Label>
                    <Input
                      type="date"
                      value={filtroDataInicio}
                      onChange={(e) => setFiltroDataInicio(e.target.value)}
                      className="bg-background h-9 w-40"
                    />
                  </div>
                  <div>
                    <Label className="input-label text-xs">Data fim</Label>
                    <Input
                      type="date"
                      value={filtroDataFim}
                      onChange={(e) => setFiltroDataFim(e.target.value)}
                      className="bg-background h-9 w-40"
                    />
                  </div>
                  {temFiltro && (
                    <Button variant="ghost" size="sm" onClick={() => { setFiltroDataInicio(''); setFiltroDataFim(''); }}>
                      Limpar filtro
                    </Button>
                  )}
                </div>
              </div>

              {nenhumNoMes ? (
                <div className={`py-8 px-4 text-center rounded-lg border ${badgeSemantico.attention}`}>
                  <p className="font-medium">Nenhum faturamento foi registrado neste mês.</p>
                  <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
                    Comece registrando o faturamento do primeiro dia para acompanhar sua evolução.
                  </p>
                </div>
              ) : nenhumNoPeriodo ? (
                <div className="py-6 text-center rounded-lg bg-muted/20">
                  <p className="text-muted-foreground font-medium">Nenhum lançamento encontrado neste período</p>
                  <p className="text-sm text-muted-foreground mt-1">Ajuste as datas ou limpe o filtro para ver todos os lançamentos do mês.</p>
                </div>
              ) : !lancamentosAbertos ? (
                <Button variant="outline" onClick={() => setLancamentosAbertos(true)} className="w-full">
                  <ChevronDown size={16} className="mr-2" />
                  Ver lançamentos {temFiltro ? 'do período' : 'do mês'}
                </Button>
              ) : (
                <div className="space-y-3">
                  <Button variant="ghost" size="sm" onClick={() => setLancamentosAbertos(false)} className="mb-2">
                    <ChevronUp size={16} className="mr-2" />
                    Fechar lançamentos
                  </Button>
                  {fatFiltrados.slice().reverse().map((fat) => (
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
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => setFaturamentoExcluir({ id: fat.id, data: fat.data, total: Number(fat.total) })}>
                          <Trash2 size={14} />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        );
      })()}

      <AlertDialog open={!!faturamentoExcluir} onOpenChange={() => setFaturamentoExcluir(null)}>
        <AlertDialogContent className="bg-card">
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir lançamento?</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir o faturamento do dia {faturamentoExcluir ? format(new Date(faturamentoExcluir.data + 'T12:00:00'), 'dd/MM/yyyy', { locale: ptBR }) : ''} ({faturamentoExcluir ? formatarMoeda(faturamentoExcluir.total) : ''})? Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => { if (faturamentoExcluir) { remover(faturamentoExcluir.data); setFaturamentoExcluir(null); } }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
