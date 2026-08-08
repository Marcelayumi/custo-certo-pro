import { useState, useMemo, useEffect } from 'react';
import { toast } from 'sonner';
import {
  Target,
  TrendingUp,
  DollarSign,
  CreditCard,
  Banknote,
  ChevronDown,
  ChevronUp,
  Save,
  Plus,
  Trash2,
  Zap,
  Pencil,
  Smartphone,
  FileText,
} from 'lucide-react';
import { useMetaMensal } from '@/hooks/useMetaMensal';
import { useFaturamento } from '@/hooks/useFaturamento';
import { useConfiguracoesNegocio } from '@/hooks/useConfiguracoesNegocio';
import { useCustosFixos } from '@/hooks/useCustos';
import { useCustosVariaveisMes } from '@/hooks/useCustosVariaveisMes';
import { MonthSelector } from '@/components/ui/MonthSelector';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { InputMoeda } from '@/components/ui/InputMoeda';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageLoadingSkeleton } from '@/components/ui/PageLoadingSkeleton';
import { Skeleton } from '@/components/ui/skeleton';
import { formatarMoeda, formatarPorcentagem } from '@/lib/formatters';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { GraficoEvolucaoFaturamento } from '@/components/faturamento/GraficoEvolucaoFaturamento';
import { AssistenteInteligenteMetas } from '@/components/faturamento/AssistenteInteligenteMetas';
import { PainelSustentabilidadeMensal } from '@/components/faturamento/PainelSustentabilidadeMensal';
import { calcularSustentabilidadeMensal } from '@/lib/custos/sustentabilidadeMensal';
import { totalCustosFixosEfetivo } from '@/lib/precificacao/custoUnitarioComercial';
import {
  AVISO_PROJECAO_PRELIMINAR,
  ROTULO_META_DIARIA_NECESSARIA,
  SUBTITULO_META_DIARIA_NECESSARIA,
  SUBTITULO_PROJECAO_MENSAL,
  exibirAvisoProjecaoPreliminar,
} from '@/lib/faturamento/projecaoFaturamentoUi';
import {
  classificarProjecao,
  construirAssistenteMetas,
  mesEncerradoPorDiasRestantes,
  rotuloClassificacaoProjecao,
  semanticoBarraMeta,
  semanticoClassificacaoProjecao,
} from '@/lib/faturamento/assistenteMetas';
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
import {
  PASSO_LISTA_PRODUTOS,
  TEXTO_MOSTRAR_MENOS_PRODUTOS,
  limitarListaProgressiva,
  textoMostrarMais,
} from '@/lib/ui/listaProgressiva';
import { cn } from '@/lib/utils';

const badgeSemantico = {
  positive: 'bg-positive-surface text-positive-surface-foreground border-positive-surface-foreground/30',
  attention: 'bg-attention-surface text-attention-surface-foreground border-attention-surface-foreground/30',
  neutral: 'bg-neutral-surface text-neutral-surface-foreground border-neutral-surface-foreground/30',
  critical: 'bg-critical-surface text-critical-surface-foreground border-critical-surface-foreground/30',
} as const;

const corBarraPorSemantico = {
  positive: 'bg-positive-surface-foreground',
  attention: 'bg-attention-surface-foreground',
  critical: 'bg-critical-surface-foreground',
  neutral: 'bg-neutral-surface-foreground',
} as const;

const PASSO_LANCAMENTOS = PASSO_LISTA_PRODUTOS;

function rotuloDiasRegistrados(dias: number): string {
  if (dias === 0) return '0 dias registrados';
  if (dias === 1) return '1 dia registrado';
  return `${dias} dias registrados`;
}

function rotuloDiasUteisRestantesCurto(dias: number): string {
  if (dias <= 0) return 'Nenhum dia útil restante';
  if (dias === 1) return '1 dia útil restante';
  return `${dias} dias úteis restantes`;
}

export default function MetasCrescimento() {
  const [mesReferencia, setMesReferencia] = useState(new Date());
  const {
    isLoading: loadingMeta,
    valorMeta: metaFaturamentoMensal,
    diasFuncionamento: diasFuncionamentoMes,
    version: metaVersion,
    salvar: salvarMetaMensal,
  } = useMetaMensal(mesReferencia);

  const [metaInput, setMetaInput] = useState<number>(0);
  const [diasFuncInput, setDiasFuncInput] = useState<string>('');
  const diasFuncNum = diasFuncInput.trim() === '' ? 0 : Number(diasFuncInput);
  const diasFuncEfetivo = diasFuncNum > 0 ? diasFuncNum : diasFuncionamentoMes;

  const {
    faturamentos,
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
  } = useFaturamento(mesReferencia, diasFuncEfetivo);

  const { proLabore, trabalhaEmCasa, isConfigLoaded } = useConfiguracoesNegocio();
  const { custosFixos, isLoading: loadingFixos } = useCustosFixos();
  const {
    totalCustosVariaveisMes,
    carregandoMes: carregandoVariaveis,
    mesSincronizado: variaveisOk,
  } = useCustosVariaveisMes(mesReferencia);

  const custosFixosEfetivos = useMemo(
    () => totalCustosFixosEfetivo(custosFixos, trabalhaEmCasa),
    [custosFixos, trabalhaEmCasa],
  );

  const [detalharPagamento, setDetalharPagamento] = useState(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [lancamentosAbertos, setLancamentosAbertos] = useState(false);
  const [limiteLancamentos, setLimiteLancamentos] = useState(PASSO_LANCAMENTOS);
  const [filtroDataInicio, setFiltroDataInicio] = useState('');
  const [filtroDataFim, setFiltroDataFim] = useState('');
  const [faturamentoExcluir, setFaturamentoExcluir] = useState<{
    id: string;
    data: string;
    total: number;
  } | null>(null);

  const [novoFaturamento, setNovoFaturamento] = useState({
    data: format(new Date(), 'yyyy-MM-dd'),
    total: 0,
    credito: 0,
    debito: 0,
    dinheiro: 0,
    pix: 0,
  });

  const totalDetalhado =
    novoFaturamento.credito +
    novoFaturamento.debito +
    novoFaturamento.dinheiro +
    novoFaturamento.pix;

  useEffect(() => {
    setMetaInput(metaFaturamentoMensal);
    if (metaFaturamentoMensal > 0 && diasFuncionamentoMes > 0) {
      setDiasFuncInput(String(diasFuncionamentoMes));
    } else {
      setDiasFuncInput('');
    }
  }, [metaFaturamentoMensal, diasFuncionamentoMes, mesReferencia]);

  useEffect(() => {
    setFiltroDataInicio('');
    setFiltroDataFim('');
    setLancamentosAbertos(false);
    setLimiteLancamentos(PASSO_LANCAMENTOS);
    setEditandoId(null);
    setDetalharPagamento(false);
  }, [mesReferencia]);

  // Detalhamento sincroniza o total automaticamente
  useEffect(() => {
    if (!detalharPagamento) return;
    setNovoFaturamento((prev) =>
      prev.total === totalDetalhado ? prev : { ...prev, total: totalDetalhado },
    );
  }, [detalharPagamento, totalDetalhado]);

  const handleSalvarMeta = () => {
    if (diasFuncNum < 1 || diasFuncNum > 31) {
      toast.error('Informe quantos dias seu negócio funciona no mês (entre 1 e 31).');
      return;
    }
    salvarMetaMensal({
      valorMeta: metaInput,
      diasFuncionamento: diasFuncNum,
      version: metaVersion,
    });
  };

  const metaAlterada =
    metaInput !== metaFaturamentoMensal ||
    (metaFaturamentoMensal > 0
      ? diasFuncNum !== diasFuncionamentoMes
      : diasFuncNum > 0);

  const handleSalvarFaturamento = () => {
    const totalFinal = detalharPagamento ? totalDetalhado : novoFaturamento.total;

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
      total: 0,
      credito: 0,
      debito: 0,
      dinheiro: 0,
      pix: 0,
    });
    setDetalharPagamento(false);
  };

  const handleEditarFaturamento = (fat: {
    id: string;
    data: string;
    total: number;
    credito?: number;
    debito?: number;
    dinheiro?: number;
    pix?: number;
  }) => {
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
      total: 0,
      credito: 0,
      debito: 0,
      dinheiro: 0,
      pix: 0,
    });
    setDetalharPagamento(false);
  };

  const percentualMeta =
    metaFaturamentoMensal > 0 ? (totalMes / metaFaturamentoMensal) * 100 : 0;
  const mesSemLancamentos = mesSincronizado && diasLancados === 0;
  const temLancamentos = diasLancados > 0;
  const projecaoPreliminar =
    temLancamentos && exibirAvisoProjecaoPreliminar(mesReferencia, diasUteisDecorridos);
  const faltaParaMeta =
    metaFaturamentoMensal > 0 ? Math.max(0, metaFaturamentoMensal - totalMes) : 0;
  const mediaPorDiaLancado = diasLancados > 0 ? totalMes / diasLancados : 0;
  const metaDiariaEsperada =
    metaFaturamentoMensal > 0 && diasFuncEfetivo > 0
      ? metaFaturamentoMensal / diasFuncEfetivo
      : 0;
  /** Sem meta no mês: não inventa projeção para o card. */
  const projecaoExibida = metaFaturamentoMensal > 0 ? projecaoMensal : 0;

  /** Preferência: projeção quando há meta e dados; senão faturamento realizado. */
  const baseSustentabilidade =
    metaFaturamentoMensal > 0 && projecaoExibida > 0 ? projecaoExibida : totalMes;

  const sustentabilidadeMensal = useMemo(() => {
    const custosDisponiveis =
      isConfigLoaded &&
      !loadingFixos &&
      !carregandoVariaveis &&
      variaveisOk &&
      (custosFixos.length > 0 || totalCustosVariaveisMes > 0);
    return calcularSustentabilidadeMensal({
      faturamento: baseSustentabilidade,
      custosFixos: custosFixosEfetivos,
      custosVariaveis: totalCustosVariaveisMes,
      proLabore,
      custosDisponiveis,
    });
  }, [
    baseSustentabilidade,
    custosFixosEfetivos,
    totalCustosVariaveisMes,
    proLabore,
    isConfigLoaded,
    loadingFixos,
    carregandoVariaveis,
    variaveisOk,
    custosFixos.length,
  ]);

  const baseRotuloSustentabilidade =
    metaFaturamentoMensal > 0 && projecaoExibida > 0
      ? 'Com base na projeção mensal, custos do período e pró-labore cadastrado.'
      : 'Com base no faturamento do mês, custos do período e pró-labore cadastrado.';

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

  const mesEncerrado = mesEncerradoPorDiasRestantes(resultadoMetaDiaria);
  const classificacaoProjecao = classificarProjecao({
    projecaoMensal,
    metaMensal: metaFaturamentoMensal,
    faturamentoRealizado: totalMes,
    temLancamentos,
    mesEncerrado,
  });
  const semanticoProjecao = semanticoClassificacaoProjecao(classificacaoProjecao);
  const semanticoBarra = semanticoBarraMeta(percentualMeta, classificacaoProjecao);
  /** Mesma leitura semântica do Assistente / Projeção nos cards. */
  const semanticoMetaDiariaCard =
    resultadoMetaDiaria.status === 'meta_atingida' ||
    resultadoMetaDiaria.status === 'meta_ultrapassada'
      ? 'positive'
      : resultadoMetaDiaria.status === 'periodo_encerrado'
        ? 'critical'
        : resultadoMetaDiaria.status === 'sem_meta' || resultadoMetaDiaria.status === 'sem_dias'
          ? 'neutral'
          : temLancamentos
            ? semanticoProjecao
            : resultadoMetaDiaria.semantico;

  const assistenteMetas = useMemo(
    () =>
      construirAssistenteMetas({
        metaMensal: metaFaturamentoMensal,
        faturamentoRealizado: totalMes,
        projecaoMensal,
        diasUteisDecorridos,
        diasFuncionamento: diasFuncEfetivo,
        resultadoMetaDiaria,
        mesSincronizado,
        temLancamentos,
      }),
    [
      metaFaturamentoMensal,
      totalMes,
      projecaoMensal,
      diasUteisDecorridos,
      diasFuncEfetivo,
      resultadoMetaDiaria,
      mesSincronizado,
      temLancamentos,
    ],
  );

  if (loadingMeta) {
    return <PageLoadingSkeleton />;
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        titulo="Metas & Crescimento"
        acao={
          <MonthSelector
            mesReferencia={mesReferencia}
            onChange={setMesReferencia}
            detalhe={carregandoMes ? 'Carregando...' : rotuloDiasRegistrados(diasLancados)}
          />
        }
      />

      {!carregandoMes && assistenteMetas && (
        <AssistenteInteligenteMetas resumo={assistenteMetas} />
      )}

      <Card className={`border ${badgeSemantico.neutral}`}>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg flex items-center gap-2">
            <Target size={24} className="text-muted-foreground" />
            Meta de Faturamento Mensal
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label className="input-label">Meta mensal (R$)</Label>
              <InputMoeda
                value={metaInput}
                onChange={setMetaInput}
                className="bg-background text-xl h-12"
              />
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
                Usamos essa informação para calcular quanto você precisa faturar por dia para
                atingir a meta.
              </p>
            </div>
            <div className="flex flex-col">
              <Label className="input-label opacity-0 select-none hidden md:block" aria-hidden="true">
                &nbsp;
              </Label>
              {metaAlterada && (
                <Button onClick={handleSalvarMeta} size="lg" className="w-full">
                  <Save size={18} className="mr-2" />
                  Salvar
                </Button>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="rounded-lg border bg-muted/20 px-3 py-2">
                <p className="text-xs text-muted-foreground">Meta mensal</p>
                <p className="text-sm font-semibold tabular-nums">
                  {formatarMoeda(metaFaturamentoMensal)}
                </p>
              </div>
              <div className="rounded-lg border bg-muted/20 px-3 py-2">
                <p className="text-xs text-muted-foreground">Já faturado</p>
                <p className="text-sm font-semibold tabular-nums">{formatarMoeda(totalMes)}</p>
              </div>
              <div className="rounded-lg border bg-muted/20 px-3 py-2">
                <p className="text-xs text-muted-foreground">Quanto falta</p>
                <p className="text-sm font-semibold tabular-nums">
                  {formatarMoeda(faltaParaMeta)}
                </p>
              </div>
              <div className="rounded-lg border bg-muted/20 px-3 py-2">
                <p className="text-xs text-muted-foreground">Dias úteis restantes</p>
                <p className="text-sm font-semibold tabular-nums">
                  {metaFaturamentoMensal > 0 ? resultadoMetaDiaria.diasRestantes : '—'}
                </p>
              </div>
            </div>

            {metaFaturamentoMensal > 0 && (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm text-muted-foreground">
                    Você já alcançou{' '}
                    <span className="font-semibold text-foreground">
                      {formatarPorcentagem(percentualMeta)}
                    </span>{' '}
                    da meta
                  </p>
                  {percentualMeta >= 100 && (
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full border font-medium ${badgeSemantico.positive}`}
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
                        corBarraPorSemantico[semanticoBarra],
                      )}
                      style={{ width: `${Math.min(100, percentualMeta)}%` }}
                    />
                  </div>
                  <span className="font-bold text-lg shrink-0 text-foreground">
                    {formatarPorcentagem(percentualMeta)}
                  </span>
                </div>

                {percentualMeta >= 100 && (
                  <Alert className={`${badgeSemantico.positive} border`}>
                    <AlertDescription className="text-sm leading-relaxed">
                      Excelente! Você já atingiu sua meta deste mês.
                    </AlertDescription>
                  </Alert>
                )}
              </>
            )}
          </div>
        </CardContent>
      </Card>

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

            <Card className={`border ${badgeSemantico[semanticoProjecao]}`}>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className={`p-3 rounded-xl border ${badgeSemantico[semanticoProjecao]}`}>
                    <TrendingUp className="text-muted-foreground" size={24} />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm text-muted-foreground">Projeção Mensal</p>
                      {metaFaturamentoMensal > 0 && (
                        <span
                          className={`text-[11px] px-2 py-0.5 rounded-full border font-medium ${badgeSemantico[semanticoProjecao]}`}
                        >
                          {rotuloClassificacaoProjecao(classificacaoProjecao)}
                        </span>
                      )}
                    </div>
                    <p className="text-3xl font-bold text-foreground">
                      {formatarMoeda(projecaoExibida)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {classificacaoProjecao === 'sem-meta'
                        ? 'Defina uma meta para este mês para acompanhar a projeção.'
                        : classificacaoProjecao === 'sem-dados'
                          ? 'A projeção será calculada automaticamente após o primeiro faturamento registrado.'
                          : mesEncerrado
                            ? 'Resultado com base no faturamento já registrado neste mês.'
                            : SUBTITULO_PROJECAO_MENSAL}
                    </p>
                    {projecaoPreliminar && classificacaoProjecao !== 'sem-dados' && (
                      <p className="text-xs text-attention-surface-foreground mt-1">
                        {AVISO_PROJECAO_PRELIMINAR}
                      </p>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className={`border ${badgeSemantico[semanticoMetaDiariaCard]}`}>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div
                    className={`p-3 rounded-xl border ${badgeSemantico[semanticoMetaDiariaCard]}`}
                  >
                    <Zap className="text-muted-foreground" size={24} />
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">{ROTULO_META_DIARIA_NECESSARIA}</p>
                    <p className="text-3xl font-bold text-foreground">
                      {resultadoMetaDiaria.metaDiariaNecessaria > 0
                        ? `${formatarMoeda(resultadoMetaDiaria.metaDiariaNecessaria)}/dia`
                        : resultadoMetaDiaria.metaAtingida
                          ? 'Meta atingida'
                          : '—'}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {mesEncerrado && !resultadoMetaDiaria.metaAtingida
                        ? 'O mês já foi encerrado. Não há dias úteis restantes para uma nova meta diária.'
                        : SUBTITULO_META_DIARIA_NECESSARIA}
                    </p>
                    {resultadoMetaDiaria.diasRestantes > 0 &&
                      !resultadoMetaDiaria.metaAtingida && (
                        <p className="text-xs text-muted-foreground mt-1">
                          {rotuloDiasUteisRestantesCurto(resultadoMetaDiaria.diasRestantes)}
                        </p>
                      )}
                    {mesEncerrado && !resultadoMetaDiaria.metaAtingida && (
                      <p className="text-xs text-muted-foreground mt-1">Mês encerrado</p>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      {!carregandoMes && !loadingFixos && !carregandoVariaveis && (
        <PainelSustentabilidadeMensal
          analise={sustentabilidadeMensal}
          baseRotulo={baseRotuloSustentabilidade}
        />
      )}

      {mesSemLancamentos && !carregandoMes && (
        <Alert className={`${badgeSemantico.attention} border`}>
          <AlertDescription className="text-sm leading-relaxed space-y-1">
            <p>Você ainda não registrou nenhum faturamento neste mês.</p>
            <p>
              Assim que registrar o primeiro lançamento, o CustoCerto começará a acompanhar
              automaticamente sua evolução e suas metas.
            </p>
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader className="pb-3 pt-5">
          <CardTitle className="text-lg flex items-center gap-2">
            {editandoId ? <Pencil size={20} /> : <Plus size={20} />}
            {editandoId ? 'Editar Faturamento' : 'Lançar Faturamento do Dia'}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 pt-0">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <Label className="input-label">Data</Label>
              <Input
                type="date"
                value={novoFaturamento.data}
                onChange={(e) =>
                  setNovoFaturamento((prev) => ({ ...prev, data: e.target.value }))
                }
                className="bg-background"
              />
            </div>
            {!detalharPagamento && (
              <div>
                <Label className="input-label">Valor total do dia</Label>
                <InputMoeda
                  value={novoFaturamento.total}
                  onChange={(v) => setNovoFaturamento((prev) => ({ ...prev, total: v }))}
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
            <div className="border rounded-lg p-3 bg-muted/20 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label className="font-medium text-sm flex items-center gap-2">
                  <CreditCard size={16} />
                  Detalhar por forma de pagamento
                </Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setDetalharPagamento(false)}
                >
                  Informar apenas o valor total
                </Button>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div>
                  <Label className="input-label flex items-center gap-2">
                    <CreditCard size={14} /> Crédito
                  </Label>
                  <InputMoeda
                    value={novoFaturamento.credito}
                    onChange={(v) => setNovoFaturamento((prev) => ({ ...prev, credito: v }))}
                    className="bg-background"
                  />
                </div>
                <div>
                  <Label className="input-label flex items-center gap-2">
                    <CreditCard size={14} /> Débito
                  </Label>
                  <InputMoeda
                    value={novoFaturamento.debito}
                    onChange={(v) => setNovoFaturamento((prev) => ({ ...prev, debito: v }))}
                    className="bg-background"
                  />
                </div>
                <div>
                  <Label className="input-label flex items-center gap-2">
                    <Smartphone size={14} /> PIX
                  </Label>
                  <InputMoeda
                    value={novoFaturamento.pix}
                    onChange={(v) => setNovoFaturamento((prev) => ({ ...prev, pix: v }))}
                    className="bg-background"
                  />
                </div>
                <div>
                  <Label className="input-label flex items-center gap-2">
                    <Banknote size={14} /> Dinheiro
                  </Label>
                  <InputMoeda
                    value={novoFaturamento.dinheiro}
                    onChange={(v) => setNovoFaturamento((prev) => ({ ...prev, dinheiro: v }))}
                    className="bg-background"
                  />
                </div>
              </div>
              <p className="text-sm text-muted-foreground">
                Total do dia sincronizado: {formatarMoeda(totalDetalhado)}
              </p>
            </div>
          )}

          <div className="flex gap-2">
            <Button onClick={handleSalvarFaturamento}>
              <Save size={16} className="mr-2" />
              {editandoId ? 'Atualizar' : 'Salvar Faturamento'}
            </Button>
            {editandoId && (
              <Button variant="outline" onClick={cancelarEdicao}>
                Cancelar
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <GraficoEvolucaoFaturamento
        faturamentos={faturamentos}
        mesReferencia={mesReferencia}
        mediaPorDiaUtil={mediaDiaria}
        mediaPorDiaLancado={mediaPorDiaLancado}
        metaDiariaEsperada={metaDiariaEsperada}
      />

      {(() => {
        const fatFiltrados = faturamentos.filter((f) => {
          if (filtroDataInicio && f.data < filtroDataInicio) return false;
          if (filtroDataFim && f.data > filtroDataFim) return false;
          return true;
        });
        const fatOrdenados = fatFiltrados.slice().reverse();
        const listaProgressiva = limitarListaProgressiva(
          fatOrdenados,
          false,
          limiteLancamentos,
          PASSO_LANCAMENTOS,
        );
        const fatVisiveis = listaProgressiva.itens;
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
                    {fatFiltrados.length} dias {temFiltro ? 'no período' : 'registrados'} · Total{' '}
                    {formatarMoeda(totalFiltrado)}
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground">
                  Refine os lançamentos do mês por período:
                </p>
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
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setFiltroDataInicio('');
                        setFiltroDataFim('');
                      }}
                    >
                      Limpar filtro
                    </Button>
                  )}
                </div>
              </div>

              {nenhumNoMes ? (
                <div className={`py-8 px-4 text-center rounded-lg border ${badgeSemantico.attention}`}>
                  <p className="font-medium">
                    Você ainda não registrou nenhum faturamento neste mês.
                  </p>
                  <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
                    Assim que registrar o primeiro lançamento, o CustoCerto começará a acompanhar
                    automaticamente sua evolução e suas metas.
                  </p>
                </div>
              ) : nenhumNoPeriodo ? (
                <div className="py-6 text-center rounded-lg bg-muted/20">
                  <p className="text-muted-foreground font-medium">
                    Nenhum lançamento encontrado neste período
                  </p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Ajuste as datas ou limpe o filtro para ver todos os lançamentos do mês.
                  </p>
                </div>
              ) : !lancamentosAbertos ? (
                <Button
                  variant="outline"
                  onClick={() => {
                    setLancamentosAbertos(true);
                    setLimiteLancamentos(PASSO_LANCAMENTOS);
                  }}
                  className="w-full"
                >
                  <ChevronDown size={16} className="mr-2" />
                  Ver lançamentos {temFiltro ? 'do período' : 'do mês'}
                </Button>
              ) : (
                <div className="space-y-3">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setLancamentosAbertos(false);
                      setLimiteLancamentos(PASSO_LANCAMENTOS);
                    }}
                    className="mb-2"
                  >
                    <ChevronUp size={16} className="mr-2" />
                    Recolher
                  </Button>
                  {fatVisiveis.map((fat) => (
                    <div
                      key={fat.id}
                      className="flex items-center justify-between p-3 bg-muted/30 rounded-lg"
                    >
                      <div className="flex-1">
                        <p className="font-medium">
                          {format(new Date(fat.data + 'T12:00:00'), 'dd/MM/yyyy', {
                            locale: ptBR,
                          })}
                        </p>
                        {(fat.credito || fat.debito || fat.dinheiro || fat.pix) && (
                          <p className="text-xs text-muted-foreground">
                            {fat.credito ? `Crédito: ${formatarMoeda(Number(fat.credito))}` : ''}
                            {fat.debito ? ` | Débito: ${formatarMoeda(Number(fat.debito))}` : ''}
                            {fat.pix ? ` | PIX: ${formatarMoeda(Number(fat.pix))}` : ''}
                            {fat.dinheiro
                              ? ` | Dinheiro: ${formatarMoeda(Number(fat.dinheiro))}`
                              : ''}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-success">
                          {formatarMoeda(Number(fat.total))}
                        </span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => handleEditarFaturamento(fat)}
                        >
                          <Pencil size={14} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive hover:text-destructive"
                          onClick={() =>
                            setFaturamentoExcluir({
                              id: fat.id,
                              data: fat.data,
                              total: Number(fat.total),
                            })
                          }
                        >
                          <Trash2 size={14} />
                        </Button>
                      </div>
                    </div>
                  ))}
                  {listaProgressiva.precisaControle && !listaProgressiva.tudoVisivel && (
                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={() =>
                        setLimiteLancamentos((atual) => atual + PASSO_LANCAMENTOS)
                      }
                    >
                      {textoMostrarMais(listaProgressiva.restante, PASSO_LANCAMENTOS)}
                    </Button>
                  )}
                  {listaProgressiva.precisaControle && listaProgressiva.tudoVisivel && (
                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={() => setLimiteLancamentos(PASSO_LANCAMENTOS)}
                    >
                      {TEXTO_MOSTRAR_MENOS_PRODUTOS}
                    </Button>
                  )}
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
              Tem certeza que deseja excluir o faturamento do dia{' '}
              {faturamentoExcluir
                ? format(new Date(faturamentoExcluir.data + 'T12:00:00'), 'dd/MM/yyyy', {
                    locale: ptBR,
                  })
                : ''}{' '}
              ({faturamentoExcluir ? formatarMoeda(faturamentoExcluir.total) : ''})? Esta ação não
              pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (faturamentoExcluir) {
                  remover(faturamentoExcluir.data);
                  setFaturamentoExcluir(null);
                }
              }}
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
