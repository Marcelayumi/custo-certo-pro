import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Settings, Percent, DollarSign, Home, Building2, Info, Pencil, ChevronDown, ChevronRight, ChevronUp, CalendarIcon, X, CreditCard, Banknote, Smartphone, Wallet, CircleHelp } from 'lucide-react';
import { toast } from 'sonner';
import {
  consumirNavegacaoContextual,
  NAVEGACAO_CONTEXTUAL_QUERY,
} from '@/lib/navigation/navegacaoContextual';
import { useCustosFixos, useDespesasVariaveis } from '@/hooks/useCustos';
import { useConfiguracoesNegocio } from '@/hooks/useConfiguracoesNegocio';
import { useCustosVariaveisMes } from '@/hooks/useCustosVariaveisMes';
import { useFaturamento } from '@/hooks/useFaturamento';
import { useMaoDeObraNegocio } from '@/hooks/useMaoDeObraNegocio';
import { SecaoMaoDeObra } from '@/components/precificacao/SecaoMaoDeObra';
import { SecaoProLabore } from '@/components/custos/SecaoProLabore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { InputMoeda } from '@/components/ui/InputMoeda';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageLoadingSkeleton } from '@/components/ui/PageLoadingSkeleton';
import { formatarMoeda, formatarNomeExibicao } from '@/lib/formatters';
import { Switch } from '@/components/ui/switch';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { format, isWithinInterval, startOfDay, endOfDay, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { custoFixoRateadoPorUnidade, totalCustosFixosEfetivo as calcTotalCustosFixosEfetivo } from '@/lib/precificacao/custoUnitarioComercial';
import { atualizarConfiguracaoNegocioSerializado } from '@/lib/custos/atualizarConfiguracaoNegocio';
import {
  CATEGORIAS_DESPESA_VARIAVEL,
  isCategoriaDespesaVariavelLegado,
  rotuloCategoriaDespesaVariavel,
  type CategoriaDespesaVariavelLegado,
} from '@/lib/custos/categoriasDespesaVariavel';
import { useTenantId } from '@/lib/auth/tenantScope';
import {
  AjudaRateioCustosFixosCollapsible,
  AvisoVolumeMensalBaixo,
  FormulaCustoFixoPorUnidade,
  TooltipVolumeUnidadesComerciais,
} from '@/components/custos/CustoFixoRateioUx';
import { GuidedStepBanner } from '@/components/onboarding/GuidedStepBanner';
import { useGuidedCelebration } from '@/hooks/useGuidedCelebration';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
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

const badgeSemantico = {
  neutral: 'bg-neutral-surface text-neutral-surface-foreground border-neutral-surface-foreground/30',
  attention: 'bg-attention-surface text-attention-surface-foreground border-attention-surface-foreground/30',
  critical: 'bg-critical-surface text-critical-surface-foreground border-critical-surface-foreground/30',
} as const;

/** Ações intermediárias de cadastro — neutras, sem competir com CTAs principais. */
const classeBotaoAcaoMontagem =
  'w-full sm:w-auto h-9 bg-background text-foreground border-border font-normal hover:bg-muted/40';

/** Destaque temporário após salvar um novo registro. */
const classeItemDestacado =
  'ring-2 ring-primary/40 bg-primary/5 border border-primary/25 animate-fade-in';

/** Destaque guiado a partir do Dashboard (média de unidades vendidas). */
const classeDestaqueMediaVendas =
  'ring-2 ring-attention-surface-foreground/60 border-attention-surface-foreground/50 bg-attention-surface/20 shadow-[0_0_0_4px_hsla(43,90%,28%,0.12)] transition-shadow duration-300';

const FOCO_MEDIA_VENDAS = 'media-vendas';

const MEDALHAS = ['🥇', '🥈', '🥉'] as const;

function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);
  useEffect(() => {
    const handler = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(handler);
  }, [value, delay]);
  return debouncedValue;
}

const SUGESTOES_PERCENTUAL: Record<string, { min: number; max: number; padrao: number }> = {
  'Água': { min: 20, max: 40, padrao: 30 },
  'Energia': { min: 30, max: 50, padrao: 40 },
  'Internet': { min: 40, max: 60, padrao: 50 },
  'Aluguel': { min: 20, max: 40, padrao: 30 },
};

export default function Custos() {
  const queryClient = useQueryClient();
  const tenantId = useTenantId();
  const [searchParams, setSearchParams] = useSearchParams();
  const { celebration, showCelebration, irParaProximo } = useGuidedCelebration();
  const { custosFixos, totalCustosFixos, isLoading: loadingFixos, atualizar: atualizarFixo, adicionarAsync: adicionarFixoAsync, remover: removerFixo } = useCustosFixos();
  const { custosVariaveis, isLoading: loadingVariaveis, atualizar: atualizarVariavel, adicionarAsync: adicionarVariavelAsync, remover: removerVariavel } = useDespesasVariaveis();
  const {
    config,
    trabalhaEmCasa,
    tipoLocal,
    volumeMensalEstimado,
    salarioProducao,
    diasProducaoMes,
    horasProducaoDia,
    atualizar: atualizarConfigNegocio,
    isLoading: loadingConfig,
    isConfigLoaded,
    configError,
  } = useConfiguracoesNegocio();
  const {
    totalCustosVariaveisMes: totalVariaveisAnalise,
    carregandoMes: carregandoVariaveisAnalise,
    mesSincronizado: variaveisAnaliseSincronizadas,
  } = useCustosVariaveisMes();
  const {
    totalMes: faturamentoMesAtual,
    carregandoMes: carregandoFaturamento,
    mesSincronizado: faturamentoSincronizado,
  } = useFaturamento();
  const [maoObraAberta, setMaoObraAberta] = useState(false);
  const maoDeObra = useMaoDeObraNegocio({
    negocioId: config?.id ?? '',
    salarioProducao,
    diasProducaoMes,
    horasProducaoDia,
    isConfigLoaded,
    onSalvoPeloUsuario: () => setMaoObraAberta(false),
  });

  const secaoCustoFixoRef = useRef<HTMLDivElement>(null);
  const inputVolumeRef = useRef<HTMLInputElement>(null);
  const [destacarMediaVendas, setDestacarMediaVendas] = useState(false);
  const [popoverMediaVendasAberto, setPopoverMediaVendasAberto] = useState(false);
  const [guiaMediaVendasTick, setGuiaMediaVendasTick] = useState(0);

  const [dialogFixoAberto, setDialogFixoAberto] = useState(false);
  const [dialogVariavelAberto, setDialogVariavelAberto] = useState(false);
  const [dialogAjudaFixosAberto, setDialogAjudaFixosAberto] = useState(false);
  const [novoVariavelValor, setNovoVariavelValor] = useState<number>(0);
  const [novoVariavelData, setNovoVariavelData] = useState<Date>(new Date());
  const [fixosAbertos, setFixosAbertos] = useState(false);
  const [variaveisAbertos, setVariaveisAbertos] = useState(false);
  const [destacadoFixoId, setDestacadoFixoId] = useState<string | null>(null);
  const [destacadoVariavelId, setDestacadoVariavelId] = useState<string | null>(null);
  const [filtroPeriodoAberto, setFiltroPeriodoAberto] = useState(false);
  const [novoFixoNome, setNovoFixoNome] = useState('');
  const [novoFixoValor, setNovoFixoValor] = useState<number>(0);
  const [novoFixoCompartilhado, setNovoFixoCompartilhado] = useState(false);
  const [novoFixoPercentual, setNovoFixoPercentual] = useState(100);
  const [novoVariavelNome, setNovoVariavelNome] = useState('');
  const [novoVariavelCategoria, setNovoVariavelCategoria] = useState<CategoriaDespesaVariavelLegado | ''>('');
  const [erroCategoriaVariavel, setErroCategoriaVariavel] = useState(false);
  const [filtroDataInicio, setFiltroDataInicio] = useState<Date | undefined>(undefined);
  const [filtroDataFim, setFiltroDataFim] = useState<Date | undefined>(undefined);
  const filtroAtivo = filtroDataInicio && filtroDataFim;
  
  const [mesSelecionado, setMesSelecionado] = useState<string>('');
  const [custoFixoExcluir, setCustoFixoExcluir] = useState<any>(null);
  const [custoVariavelExcluir, setCustoVariavelExcluir] = useState<any>(null);

  const mesesDisponiveis = useMemo(() => {
    const mapa = new Map<string, Date>();
    custosVariaveis.forEach((c: any) => {
      const dataCusto = c.data_lancamento ? parseISO(c.data_lancamento) : parseISO(c.created_at);
      const chave = format(dataCusto, 'yyyy-MM');
      if (!mapa.has(chave)) {
        mapa.set(chave, new Date(dataCusto.getFullYear(), dataCusto.getMonth(), 1));
      }
    });

    return Array.from(mapa.entries())
      .sort((a, b) => b[1].getTime() - a[1].getTime())
      .map(([chave, data]) => ({
        chave,
        data,
        label: format(data, 'MMMM yyyy', { locale: ptBR }),
      }));
  }, [custosVariaveis]);

  useEffect(() => {
    if (!mesSelecionado && mesesDisponiveis.length > 0) {
      setMesSelecionado(mesesDisponiveis[0].chave);
    }
  }, [mesesDisponiveis, mesSelecionado]);

  const custosVariaveisDoMes = useMemo(() => {
    if (!mesSelecionado) return [];

    return custosVariaveis.filter((c: any) => {
      const dataCusto = c.data_lancamento ? parseISO(c.data_lancamento) : parseISO(c.created_at);
      const chave = format(dataCusto, 'yyyy-MM');
      if (chave !== mesSelecionado) return false;

      if (filtroDataInicio && filtroDataFim) {
        return isWithinInterval(dataCusto, {
          start: startOfDay(filtroDataInicio),
          end: endOfDay(filtroDataFim),
        });
      }

      return true;
    });
  }, [custosVariaveis, mesSelecionado, filtroDataInicio, filtroDataFim]);

  const resumoFiltro = useMemo(() => {
    const total = custosVariaveisDoMes.reduce((acc, c) => acc + Number(c.valor), 0);
    const items = custosVariaveisDoMes;
    const porPagamento = {
      credito: items.filter(c => (c as any).forma_pagamento === 'credito').reduce((acc, c) => acc + Number(c.valor), 0),
      debito: items.filter(c => (c as any).forma_pagamento === 'debito').reduce((acc, c) => acc + Number(c.valor), 0),
      pix: items.filter(c => (c as any).forma_pagamento === 'pix').reduce((acc, c) => acc + Number(c.valor), 0),
      dinheiro: items.filter(c => !((c as any).forma_pagamento) || (c as any).forma_pagamento === 'dinheiro').reduce((acc, c) => acc + Number(c.valor), 0),
    };
    return { total, porPagamento, quantidade: items.length };
  }, [custosVariaveisDoMes]);
  
  const [vendasTexto, setVendasTexto] = useState('');
  const [volumeEditado, setVolumeEditado] = useState(false);
  const ultimoVolumeSalvo = useRef<number | null>(null);
  const [volumeSalvoStatus, setVolumeSalvoStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  const volumeMensalAtual = useMemo(() => {
    const parsed = parseInt(vendasTexto.replace(/\D/g, ''), 10);
    if (Number.isFinite(parsed) && parsed >= 1) return parsed;
    if (isConfigLoaded) return volumeMensalEstimado;
    return 100;
  }, [vendasTexto, isConfigLoaded, volumeMensalEstimado]);

  const salvarVolumeMensal = useCallback(
    async (valor: number) => {
      const normalizado = Math.max(1, Math.floor(Number(valor) || 1));
      if (normalizado === ultimoVolumeSalvo.current) {
        setVolumeEditado(false);
        return;
      }

      setVolumeSalvoStatus('saving');
      try {
        if (!tenantId) {
          throw new Error('Sessão inválida. Faça login novamente.');
        }
        await atualizarConfiguracaoNegocioSerializado(queryClient, tenantId, {
          volumeVendasMensalEstimado: normalizado,
        });
        ultimoVolumeSalvo.current = normalizado;
        setVendasTexto(String(normalizado));
        setVolumeEditado(false);
        setVolumeSalvoStatus('saved');
        toast.success('Custo fixo por unidade recalculado com sucesso.');
        window.setTimeout(() => {
          setVolumeSalvoStatus((s) => (s === 'saved' ? 'idle' : s));
        }, 2500);
      } catch {
        setVolumeSalvoStatus('error');
      }
    },
    [queryClient, tenantId],
  );

  const limparFiltro = () => {
    setFiltroDataInicio(undefined);
    setFiltroDataFim(undefined);
  };

  useEffect(() => {
    if (!isConfigLoaded || volumeEditado) return;
    setVendasTexto(String(volumeMensalEstimado));
    ultimoVolumeSalvo.current = volumeMensalEstimado;
  }, [volumeMensalEstimado, isConfigLoaded, volumeEditado]);

  useEffect(() => {
    if (configError) {
      console.error('[Custos] Falha ao carregar configuração do negócio:', configError);
    }
  }, [configError]);

  useEffect(() => {
    if (!destacadoFixoId) return;
    const timer = window.setTimeout(() => setDestacadoFixoId(null), 5000);
    return () => window.clearTimeout(timer);
  }, [destacadoFixoId]);

  useEffect(() => {
    if (!destacadoVariavelId) return;
    const timer = window.setTimeout(() => setDestacadoVariavelId(null), 5000);
    return () => window.clearTimeout(timer);
  }, [destacadoVariavelId]);

  useEffect(() => {
    if (searchParams.get(NAVEGACAO_CONTEXTUAL_QUERY) !== FOCO_MEDIA_VENDAS) return;
    consumirNavegacaoContextual('custos', FOCO_MEDIA_VENDAS);
    setGuiaMediaVendasTick((tick) => tick + 1);
    const next = new URLSearchParams(searchParams);
    next.delete(NAVEGACAO_CONTEXTUAL_QUERY);
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    if (guiaMediaVendasTick === 0) return;

    const timer = window.setTimeout(() => {
      secaoCustoFixoRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setDestacarMediaVendas(true);
      setPopoverMediaVendasAberto(true);
      inputVolumeRef.current?.focus({ preventScroll: true });
      inputVolumeRef.current?.select();
    }, 120);

    const clearHighlight = window.setTimeout(() => {
      setDestacarMediaVendas(false);
    }, 3120);

    const clearPopover = window.setTimeout(() => {
      setPopoverMediaVendasAberto(false);
    }, 8000);

    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(clearHighlight);
      window.clearTimeout(clearPopover);
    };
  }, [guiaMediaVendasTick]);

  useEffect(() => {
    if (!volumeEditado) return;
    const parsed = parseInt(vendasTexto.replace(/\D/g, ''), 10);
    if (!Number.isFinite(parsed) || parsed < 1) return;
    if (parsed === ultimoVolumeSalvo.current) return;

    const timer = window.setTimeout(() => {
      void salvarVolumeMensal(parsed);
    }, 800);

    return () => window.clearTimeout(timer);
  }, [vendasTexto, volumeEditado, salvarVolumeMensal]);

  const totalCustosFixosEfetivo = calcTotalCustosFixosEfetivo(custosFixos, trabalhaEmCasa);

  const custoFixoPorUnidade = custoFixoRateadoPorUnidade(custosFixos, volumeMensalAtual, trabalhaEmCasa);

  const totalCustosVariaveisMes = useMemo(
    () => custosVariaveisDoMes.reduce((acc, c) => acc + Number(c.valor), 0),
    [custosVariaveisDoMes],
  );

  const maioresCustos = useMemo(() => {
    const itens: { nome: string; valor: number }[] = [];

    custosFixos
      .filter((c) => c.ativo)
      .forEach((c) => {
        const valor = Number(c.valor);
        const percentual =
          trabalhaEmCasa && (c as any).compartilhado
            ? Number((c as any).percentual_negocio || 100) / 100
            : 1;
        itens.push({ nome: c.nome, valor: valor * percentual });
      });

    custosVariaveisDoMes.forEach((c) => {
      itens.push({ nome: c.nome, valor: Number(c.valor) });
    });

    return itens.sort((a, b) => b.valor - a.valor).slice(0, 3);
  }, [custosFixos, custosVariaveisDoMes, trabalhaEmCasa]);

  const handleAdicionarFixo = async () => {
    if (!novoFixoNome.trim()) return;
    const eraPrimeiroCusto =
      custosFixos.filter((c) => c.ativo).length === 0 && custosVariaveis.length === 0;
    try {
      const created = await adicionarFixoAsync({
        nome: novoFixoNome,
        valor: novoFixoValor,
        compartilhado: trabalhaEmCasa && novoFixoCompartilhado,
        percentual_negocio: novoFixoCompartilhado ? novoFixoPercentual : 100,
      });
      setDestacadoFixoId(created.id);
      setFixosAbertos(true);
      setNovoFixoNome('');
      setNovoFixoValor(0);
      setNovoFixoCompartilhado(false);
      setNovoFixoPercentual(100);
      setDialogFixoAberto(false);
      if (eraPrimeiroCusto) {
        showCelebration('primeiros_custos');
      }
    } catch {
      // toast tratado no hook
    }
  };

  const handleAdicionarVariavel = async () => {
    if (!novoVariavelNome.trim()) return;
    if (!isCategoriaDespesaVariavelLegado(novoVariavelCategoria)) {
      setErroCategoriaVariavel(true);
      return;
    }
    const eraPrimeiroCusto =
      custosFixos.filter((c) => c.ativo).length === 0 && custosVariaveis.length === 0;
    const dataLancamento = format(novoVariavelData, 'yyyy-MM-dd');
    try {
      const created = await adicionarVariavelAsync({
        nome: novoVariavelNome,
        tipo: 'fixo',
        valor: novoVariavelValor,
        forma_pagamento: 'dinheiro',
        data_lancamento: dataLancamento,
        categoria: novoVariavelCategoria,
      });
      setMesSelecionado(format(novoVariavelData, 'yyyy-MM'));
      setDestacadoVariavelId(created.id);
      setVariaveisAbertos(true);
      setNovoVariavelNome('');
      setNovoVariavelCategoria('');
      setErroCategoriaVariavel(false);
      setNovoVariavelValor(0);
      setNovoVariavelData(new Date());
      setDialogVariavelAberto(false);
      if (eraPrimeiroCusto) {
        showCelebration('primeiros_custos');
      }
    } catch {
      // toast tratado no hook
    }
  };

  const fecharDialogVariavel = (aberto: boolean) => {
    setDialogVariavelAberto(aberto);
    if (!aberto) {
      setNovoVariavelNome('');
      setNovoVariavelCategoria('');
      setErroCategoriaVariavel(false);
      setNovoVariavelValor(0);
      setNovoVariavelData(new Date());
    }
  };

  const handleAtualizarFixo = useCallback((id: string, valor: number) => {
    atualizarFixo({ id, valor });
  }, [atualizarFixo]);

  const handleAtualizarVariavel = useCallback((id: string, valor: number) => {
    atualizarVariavel({ id, valor });
  }, [atualizarVariavel]);

  if (loadingFixos || loadingVariaveis || loadingConfig) {
    return <PageLoadingSkeleton variant="blocks" />;
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader titulo="Custos Fixos e Variáveis" />

      {celebration && (
        <GuidedStepBanner celebration={celebration} onContinuar={irParaProximo} />
      )}

      {/* Contexto do Negócio */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Home size={20} />
            Onde você trabalha?
          </CardTitle>
          <CardDescription>
            Escolha onde o negócio funciona para calcular melhor os custos mensais.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RadioGroup 
            value={tipoLocal} 
            onValueChange={(value) => atualizarConfigNegocio({ tipo_local: value })}
            className="flex gap-4"
          >
            <div className="flex items-center space-x-2 p-3 rounded-lg border bg-background flex-1">
              <RadioGroupItem value="casa" id="casa" />
              <Label htmlFor="casa" className="cursor-pointer flex items-center gap-2 flex-1">
                <Home size={16} />
                Em casa
              </Label>
            </div>
            <div className="flex items-center space-x-2 p-3 rounded-lg border bg-background flex-1">
              <RadioGroupItem value="comercial" id="comercial" />
              <Label htmlFor="comercial" className="cursor-pointer flex items-center gap-2 flex-1">
                <Building2 size={16} />
                Ponto comercial
              </Label>
            </div>
          </RadioGroup>
        </CardContent>
      </Card>

      <SecaoMaoDeObra
        aberta={maoObraAberta}
        onAbertaChange={setMaoObraAberta}
        configurada={maoDeObra.configurada}
        totalParticipantes={maoDeObra.totalParticipantes}
        totalEquipe={maoDeObra.totalEquipe}
        horasMensais={maoDeObra.horasMensais}
        custoMinutoCalc={maoDeObra.custoMinuto}
        custoHoraCalc={maoDeObra.custoHora}
        participantes={maoDeObra.participantes}
        diasInput={maoDeObra.diasInput}
        horasInput={maoDeObra.horasInput}
        rotuloTempoPreparo={null}
        isRevendaSelecionado={false}
        onAtualizarParticipante={maoDeObra.atualizarParticipante}
        onAdicionarParticipante={maoDeObra.adicionarParticipante}
        onRemoverParticipante={maoDeObra.removerParticipante}
        onDiasChange={maoDeObra.atualizarDias}
        onHorasChange={maoDeObra.atualizarHoras}
      />

      <SecaoProLabore
        faturamento={faturamentoMesAtual}
        custosFixos={totalCustosFixosEfetivo}
        custosVariaveis={totalVariaveisAnalise}
        dadosCarregados={
          isConfigLoaded &&
          !loadingFixos &&
          !carregandoVariaveisAnalise &&
          !carregandoFaturamento &&
          variaveisAnaliseSincronizadas &&
          faturamentoSincronizado
        }
        custosCompletos={
          variaveisAnaliseSincronizadas &&
          (custosFixos.length > 0 || totalVariaveisAnalise > 0)
        }
      />

      {/* Custo Fixo por Unidade */}
      <Card
        ref={secaoCustoFixoRef}
        id="custo-fixo-por-unidade"
        className={cn(
          'border-neutral-surface-foreground/20 bg-neutral-surface/30',
          destacarMediaVendas && classeDestaqueMediaVendas,
        )}
      >
        <CardHeader className="pb-2">
          <CardTitle className="text-lg flex items-center gap-2">
            <Settings size={20} />
            Custo Fixo por Unidade
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center gap-1.5">
              <Label className="input-label mb-0">Média de unidades vendidas por mês</Label>
              <TooltipVolumeUnidadesComerciais />
            </div>
            <p className="text-xs text-muted-foreground">
              Informe o total aproximado de unidades comerciais vendidas durante um mês.
            </p>
            <ul className="text-xs text-muted-foreground list-none space-y-0.5 pl-0">
              <li>• 2.000 brigadeiros</li>
              <li>• 300 coxinhas</li>
              <li>• 200 fatias de bolo</li>
            </ul>
            <p className="text-xs text-muted-foreground">
              Total informado: <strong>{volumeMensalAtual.toLocaleString('pt-BR')} unidades</strong>
            </p>
          </div>

          <AvisoVolumeMensalBaixo volumeMensal={volumeMensalAtual} custoFixoPorUnidade={custoFixoPorUnidade} />

          {configError && (
            <Alert className={`${badgeSemantico.critical} border`}>
              <Info className="h-4 w-4" />
              <AlertDescription className="text-sm">
                Não foi possível carregar esta configuração no momento. Tente novamente.
              </AlertDescription>
            </Alert>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Input
                ref={inputVolumeRef}
                type="text"
                inputMode="numeric"
                value={vendasTexto}
                disabled={loadingConfig}
                onChange={(e) => {
                  setVolumeEditado(true);
                  setVolumeSalvoStatus('idle');
                  setVendasTexto(e.target.value.replace(/\D/g, ''));
                }}
                onBlur={() => {
                  if (!volumeEditado) return;
                  const parsed = parseInt(vendasTexto, 10);
                  if (!Number.isFinite(parsed) || parsed < 1) {
                    const restaurar = ultimoVolumeSalvo.current ?? volumeMensalEstimado;
                    setVendasTexto(String(restaurar));
                    setVolumeEditado(false);
                    return;
                  }
                  setVendasTexto(String(parsed));
                  void salvarVolumeMensal(parsed);
                }}
                className="bg-background max-w-[160px]"
                min={1}
                aria-label="Média de unidades vendidas por mês"
              />
              {popoverMediaVendasAberto && (
                <div
                  role="status"
                  className="max-w-sm rounded-md border border-attention-surface-foreground/30 bg-popover p-3 text-sm shadow-md space-y-2 animate-in fade-in-0 zoom-in-95"
                >
                  <p className="text-foreground">
                    Atualize aqui a média de unidades vendidas por mês.
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Esse valor é utilizado para recalcular automaticamente o custo fixo por unidade.
                  </p>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                    onClick={() => setPopoverMediaVendasAberto(false)}
                  >
                    Entendi
                  </Button>
                </div>
              )}
              {loadingConfig && (
                <p className="text-xs text-muted-foreground">Carregando configuração…</p>
              )}
              {!loadingConfig && volumeSalvoStatus === 'saving' && (
                <p className="text-xs text-muted-foreground">Salvando…</p>
              )}
              {!loadingConfig && volumeSalvoStatus === 'saved' && (
                <p className="text-xs text-positive-surface-foreground">Salvo automaticamente</p>
              )}
              {!loadingConfig && volumeSalvoStatus === 'error' && (
                <p className="text-xs text-critical-surface-foreground">
                  Não foi possível salvar a média de unidades vendidas. Tente novamente.
                </p>
              )}
            </div>
            <div className={`p-4 rounded-lg border ${badgeSemantico.neutral}`}>
              <p className="text-xs text-muted-foreground">Custo fixo por unidade</p>
              <p className="text-2xl font-bold text-foreground">{formatarMoeda(custoFixoPorUnidade)}</p>
            </div>
            <div className={`p-4 rounded-lg border ${badgeSemantico.neutral}`}>
              <p className="text-xs text-muted-foreground">Total custos fixos{trabalhaEmCasa ? ' (proporcional)' : ''}</p>
              <p className="text-2xl font-bold text-foreground">{formatarMoeda(totalCustosFixosEfetivo)}</p>
            </div>
          </div>

          <FormulaCustoFixoPorUnidade
            totalCustosFixos={totalCustosFixosEfetivo}
            volumeMensal={volumeMensalAtual}
            custoFixoPorUnidade={custoFixoPorUnidade}
          />

          <AjudaRateioCustosFixosCollapsible />
        </CardContent>
      </Card>

      {/* Resumo geral */}
      <div className="rounded-lg border border-border/60 bg-muted/20 px-4 py-3">
        <p className="text-sm font-medium text-foreground mb-2">Resumo dos custos</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
          <div>
            <p className="text-xs text-muted-foreground">Custos Fixos</p>
            <p className="font-semibold text-foreground">{formatarMoeda(totalCustosFixosEfetivo)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Custos Variáveis</p>
            <p className="font-semibold text-foreground">{formatarMoeda(totalCustosVariaveisMes)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Total</p>
            <p className="font-semibold text-foreground">{formatarMoeda(totalCustosFixosEfetivo + totalCustosVariaveisMes)}</p>
          </div>
        </div>
      </div>

      {maioresCustos.length > 0 && (
        <div className="rounded-lg border border-border/60 bg-muted/20 px-4 py-3">
          <p className="text-sm font-medium text-foreground mb-2">Maiores custos do negócio</p>
          <ul className="space-y-2">
            {maioresCustos.map((item, index) => (
              <li key={`${item.nome}-${index}`} className="flex items-center justify-between gap-3 text-sm">
                <span className="text-muted-foreground truncate">
                  {MEDALHAS[index] ?? '•'} {formatarNomeExibicao(item.nome)}
                </span>
                <span className="font-medium text-foreground shrink-0">{formatarMoeda(item.valor)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Custos Fixos */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <DollarSign size={20} className="text-muted-foreground" />
              <span className="flex items-center gap-1.5">
                Custos Fixos (Mensais)
                <button
                  type="button"
                  onClick={() => setDialogAjudaFixosAberto(true)}
                  className="inline-flex h-5 w-5 items-center justify-center rounded-full text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
                  aria-label="Saiba mais sobre custos fixos"
                >
                  <CircleHelp size={14} />
                </button>
              </span>
            </CardTitle>
            <CardDescription>Valores pagos independente das vendas</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {trabalhaEmCasa && (
              <Alert className={`${badgeSemantico.attention} border`}>
                <Info className="h-4 w-4" />
                <AlertDescription className="text-xs">
                  Defina apenas a parte do custo usada no negócio. Esses valores são estimativas para gestão, não contabilidade.
                </AlertDescription>
              </Alert>
            )}
            {!fixosAbertos ? (
              <Button variant="outline" onClick={() => setFixosAbertos(true)} className="w-full justify-start">
                <ChevronRight size={16} className="mr-2 shrink-0" />
                Ver custos fixos ({custosFixos.length})
              </Button>
            ) : (
              <>
                <Button variant="ghost" size="sm" onClick={() => setFixosAbertos(false)} className="mb-2 w-full justify-start px-0">
                  <ChevronDown size={16} className="mr-2 shrink-0" />
                  Ocultar custos fixos
                </Button>
                {custosFixos.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    Nenhum custo fixo cadastrado ainda.
                  </p>
                ) : (
                  custosFixos.map((custo) => (
                    <CustoFixoItem
                      key={custo.id}
                      custo={custo}
                      destacado={custo.id === destacadoFixoId}
                      trabalhaEmCasa={trabalhaEmCasa}
                      onToggle={(checked) => atualizarFixo({ id: custo.id, ativo: checked })}
                      onUpdate={handleAtualizarFixo}
                      onRemove={() => setCustoFixoExcluir(custo)}
                      onUpdateCompartilhado={(compartilhado, percentual) => {
                        atualizarFixo({ id: custo.id, compartilhado, percentual_negocio: percentual } as any);
                      }}
                    />
                  ))
                )}
              </>
            )}
            <div className="border-t border-dashed border-neutral-surface-foreground/20 pt-4">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setDialogFixoAberto(true)}
                className={classeBotaoAcaoMontagem}
              >
                <Plus size={14} className="mr-2 opacity-60" />
                Adicionar custo fixo
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Custos Variáveis — Sem taxas */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Percent size={20} className="text-muted-foreground" />
              Custos Variáveis
            </CardTitle>
            <CardDescription>
              Gastos que sobem quando você produz ou vende mais, como compras de ingredientes e embalagens.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className={`p-3 rounded-lg border ${badgeSemantico.neutral}`}>
              <p className="text-xs text-muted-foreground">Total gasto neste mês</p>
              <p className="text-xl font-bold text-foreground">{formatarMoeda(totalCustosVariaveisMes)}</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {custosVariaveisDoMes.length} {custosVariaveisDoMes.length === 1 ? 'lançamento' : 'lançamentos'}
              </p>
            </div>
            {/* Seleção de mês para visualização */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">
                Escolha o mês que deseja analisar. O total e a lista abaixo consideram apenas este mês.
              </p>
              {mesesDisponiveis.length > 0 && (
                <Select value={mesSelecionado} onValueChange={setMesSelecionado}>
                  <SelectTrigger className="w-[200px] bg-background h-8 text-xs">
                    <SelectValue placeholder="Mês analisado" />
                  </SelectTrigger>
                  <SelectContent className="bg-popover border shadow-lg">
                    {mesesDisponiveis.map((mes) => (
                      <SelectItem key={mes.chave} value={mes.chave} className="text-xs">
                        {mes.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            <Alert className={`${badgeSemantico.attention} border`}>
              <Info className="h-4 w-4" />
              <AlertDescription className="text-xs">
                Aqui entram apenas compras e outros gastos que variam com a produção/venda. Taxas de venda (cartão, iFood) ficam na tela de Precificação.
              </AlertDescription>
            </Alert>

            {/* Filtro por período — recolhido quando há poucos lançamentos */}
            <Collapsible
              open={filtroPeriodoAberto || custosVariaveisDoMes.length > 8}
              onOpenChange={setFiltroPeriodoAberto}
            >
              {custosVariaveisDoMes.length <= 8 && (
                <CollapsibleTrigger asChild>
                  <Button variant="ghost" size="sm" className="h-8 text-xs w-full justify-start px-0 text-muted-foreground hover:text-foreground">
                    <CalendarIcon size={12} className="mr-1" />
                    Filtrar por período
                    <ChevronDown size={14} className="ml-auto" />
                  </Button>
                </CollapsibleTrigger>
              )}
              <CollapsibleContent className="space-y-3">
            <div className="p-3 rounded-lg border bg-muted/20 space-y-3">
              {custosVariaveisDoMes.length > 8 && (
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <CalendarIcon size={12} />
                  Filtre os lançamentos dentro do mês selecionado.
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" size="sm" className={cn("h-8 text-xs", !filtroDataInicio && "text-muted-foreground")}>
                      <CalendarIcon size={12} className="mr-1" />
                      {filtroDataInicio ? format(filtroDataInicio, "dd/MM/yyyy") : "Data inicial"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar mode="single" selected={filtroDataInicio} onSelect={setFiltroDataInicio} initialFocus className="p-3 pointer-events-auto" locale={ptBR} />
                  </PopoverContent>
                </Popover>
                <span className="text-xs text-muted-foreground">até</span>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" size="sm" className={cn("h-8 text-xs", !filtroDataFim && "text-muted-foreground")}>
                      <CalendarIcon size={12} className="mr-1" />
                      {filtroDataFim ? format(filtroDataFim, "dd/MM/yyyy") : "Data final"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar mode="single" selected={filtroDataFim} onSelect={setFiltroDataFim} initialFocus className="p-3 pointer-events-auto" locale={ptBR} />
                  </PopoverContent>
                </Popover>
                {filtroAtivo && (
                  <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={limparFiltro}>
                    <X size={12} className="mr-1" />
                    Limpar
                  </Button>
                )}
              </div>

              {/* Resumo do período filtrado */}
              {filtroAtivo && (
                <div className="space-y-2 pt-2 border-t">
                  <p className="text-xs font-medium">
                    Período: {format(filtroDataInicio!, "dd/MM/yyyy")} a {format(filtroDataFim!, "dd/MM/yyyy")} — {resumoFiltro.quantidade} lançamento(s)
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="p-2 rounded bg-muted/40 text-center">
                      <p className="text-[10px] text-muted-foreground flex items-center justify-center gap-1"><CreditCard size={10} /> Crédito</p>
                      <p className="text-sm font-semibold">{formatarMoeda(resumoFiltro.porPagamento.credito)}</p>
                    </div>
                    <div className="p-2 rounded bg-muted/40 text-center">
                      <p className="text-[10px] text-muted-foreground flex items-center justify-center gap-1"><Banknote size={10} /> Débito</p>
                      <p className="text-sm font-semibold">{formatarMoeda(resumoFiltro.porPagamento.debito)}</p>
                    </div>
                    <div className="p-2 rounded bg-muted/40 text-center">
                      <p className="text-[10px] text-muted-foreground flex items-center justify-center gap-1"><Smartphone size={10} /> PIX</p>
                      <p className="text-sm font-semibold">{formatarMoeda(resumoFiltro.porPagamento.pix)}</p>
                    </div>
                    <div className="p-2 rounded bg-muted/40 text-center">
                      <p className="text-[10px] text-muted-foreground flex items-center justify-center gap-1"><Wallet size={10} /> Dinheiro</p>
                      <p className="text-sm font-semibold">{formatarMoeda(resumoFiltro.porPagamento.dinheiro)}</p>
                    </div>
                  </div>
                  <div className="p-2 rounded border text-center bg-neutral-surface/40">
                    <p className="text-xs text-muted-foreground">Total no período</p>
                    <p className="text-lg font-bold text-foreground">{formatarMoeda(resumoFiltro.total)}</p>
                  </div>
                </div>
              )}
            </div>
              </CollapsibleContent>
            </Collapsible>

            {!variaveisAbertos ? (
              <Button variant="outline" onClick={() => setVariaveisAbertos(true)} className="w-full justify-start">
                <ChevronRight size={16} className="mr-2 shrink-0" />
                Ver custos variáveis ({custosVariaveisDoMes.length})
              </Button>
            ) : (
              <>
                <Button variant="ghost" size="sm" onClick={() => setVariaveisAbertos(false)} className="mb-2 w-full justify-start px-0">
                  <ChevronDown size={16} className="mr-2 shrink-0" />
                  Ocultar custos variáveis
                </Button>
                {custosVariaveisDoMes.map((custo) => (
                  <CustoVariavelItem
                    key={custo.id}
                    custo={custo}
                    destacado={custo.id === destacadoVariavelId}
                    onUpdate={handleAtualizarVariavel}
                    onUpdateData={(data) => atualizarVariavel({ id: custo.id, data_lancamento: data } as any)}
                    onUpdateCategoria={(categoria) => atualizarVariavel({ id: custo.id, categoria } as any)}
                    onRemove={() => setCustoVariavelExcluir(custo)}
                  />
                ))}
                {custosVariaveisDoMes.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    {filtroAtivo
                      ? 'Nenhum custo variável encontrado neste período deste mês.'
                      : 'Nenhum custo variável encontrado neste mês.'}
                  </p>
                )}
              </>
            )}
            <div className="border-t border-dashed border-neutral-surface-foreground/20 pt-4">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setDialogVariavelAberto(true)}
                className={classeBotaoAcaoMontagem}
              >
                <Plus size={14} className="mr-2 opacity-60" />
                Adicionar custo variável
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Modal explicativo — Custos Fixos */}
      <Dialog open={dialogAjudaFixosAberto} onOpenChange={setDialogAjudaFixosAberto}>
        <DialogContent className="sm:max-w-md bg-card">
          <DialogHeader>
            <DialogTitle>O que são Custos Fixos?</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-sm text-muted-foreground py-2">
            <p>
              Custos fixos são despesas que existem mesmo quando você não realiza nenhuma venda.
            </p>
            <p className="font-medium text-foreground">Exemplos:</p>
            <ul className="list-none space-y-1 pl-0">
              <li>• Aluguel</li>
              <li>• Energia</li>
              <li>• Água</li>
              <li>• Internet</li>
              <li>• Contador</li>
              <li>• Salários administrativos</li>
            </ul>
            <p>
              O pró-labore (retirada dos proprietários) é configurado em área própria e não deve ser
              cadastrado de novo como custo fixo para evitar duplicidade.
            </p>
            <p>
              O CustoCerto utiliza essas informações para distribuir os custos entre todos os produtos vendidos durante o mês.
            </p>
          </div>
          <DialogFooter>
            <Button onClick={() => setDialogAjudaFixosAberto(false)}>Entendi</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Novo Custo Fixo */}
      <Dialog open={dialogFixoAberto} onOpenChange={setDialogFixoAberto}>
        <DialogContent className="sm:max-w-md bg-card">
          <DialogHeader>
            <DialogTitle>Novo Custo Fixo</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label className="input-label">Nome</Label>
              <Input
                placeholder="Ex: Contador, Energia, Aluguel"
                value={novoFixoNome}
                onChange={(e) => setNovoFixoNome(e.target.value)}
                className="bg-background"
              />
            </div>
            <div>
              <Label className="input-label">Valor mensal</Label>
              <InputMoeda value={novoFixoValor} onChange={setNovoFixoValor} className="bg-background" />
            </div>
            {trabalhaEmCasa && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Switch
                    checked={novoFixoCompartilhado}
                    onCheckedChange={(checked) => {
                      setNovoFixoCompartilhado(checked);
                      if (checked && novoFixoPercentual === 100) {
                        setNovoFixoPercentual(50);
                      }
                    }}
                  />
                  <span className="text-sm">Uso compartilhado com a residência</span>
                </div>
                <p className="text-xs text-muted-foreground pl-10">
                  Informe apenas a porcentagem realmente utilizada pelo negócio.
                </p>
                {novoFixoCompartilhado && (
                  <div className="flex items-center gap-2 pl-10">
                    <Input
                      type="number"
                      value={novoFixoPercentual}
                      onChange={(e) => setNovoFixoPercentual(Number(e.target.value))}
                      className="w-20 bg-background text-sm"
                      min={1}
                      max={100}
                    />
                    <span className="text-xs text-muted-foreground">% para o negócio</span>
                  </div>
                )}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogFixoAberto(false)}>Cancelar</Button>
            <Button onClick={handleAdicionarFixo} disabled={!novoFixoNome.trim()}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Novo gasto variável */}
      <Dialog open={dialogVariavelAberto} onOpenChange={fecharDialogVariavel}>
        <DialogContent className="sm:max-w-md bg-card">
          <DialogHeader>
            <DialogTitle>Novo gasto variável</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label className="input-label">Descrição</Label>
              <Input
                placeholder="Ex: Compra de farinha, Embalagens descartáveis"
                value={novoVariavelNome}
                onChange={(e) => setNovoVariavelNome(e.target.value)}
                className="bg-background"
              />
            </div>
            <div className="space-y-2">
              <Label className="input-label">Categoria</Label>
              <Select
                value={novoVariavelCategoria}
                onValueChange={(value) => {
                  setNovoVariavelCategoria(value as CategoriaDespesaVariavelLegado);
                  setErroCategoriaVariavel(false);
                }}
              >
                <SelectTrigger
                  className={cn(
                    'bg-background',
                    erroCategoriaVariavel && 'border-critical-surface-foreground/50',
                  )}
                >
                  <SelectValue placeholder="Selecione uma categoria" />
                </SelectTrigger>
                <SelectContent className="bg-popover border shadow-lg">
                  {CATEGORIAS_DESPESA_VARIAVEL.map((categoria) => (
                    <SelectItem key={categoria.id} value={categoria.id}>
                      {categoria.rotulo}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {erroCategoriaVariavel && (
                <p className="text-xs text-critical-surface-foreground">
                  Selecione uma categoria para continuar.
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                As categorias ajudam a organizar seus custos e serão utilizadas futuramente nos relatórios e análises do negócio.
              </p>
            </div>
            <div>
              <Label className="input-label">Data da compra</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className={cn("w-full justify-start text-left font-normal", !novoVariavelData && "text-muted-foreground")}>
                    <CalendarIcon size={14} className="mr-2" />
                    {format(novoVariavelData, "dd/MM/yyyy")}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar mode="single" selected={novoVariavelData} onSelect={(d) => d && setNovoVariavelData(d)} initialFocus className="p-3 pointer-events-auto" locale={ptBR} />
                </PopoverContent>
              </Popover>
            </div>
            <div>
              <Label className="input-label">Valor</Label>
              <InputMoeda value={novoVariavelValor} onChange={setNovoVariavelValor} className="bg-background" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => fecharDialogVariavel(false)}>Cancelar</Button>
            <Button onClick={handleAdicionarVariavel} disabled={!novoVariavelNome.trim()}>
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!custoFixoExcluir} onOpenChange={() => setCustoFixoExcluir(null)}>
        <AlertDialogContent className="bg-card">
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir custo fixo?</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir "{custoFixoExcluir ? formatarNomeExibicao(custoFixoExcluir.nome) : ''}"? Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => { if (custoFixoExcluir) { removerFixo(custoFixoExcluir.id); setCustoFixoExcluir(null); } }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!custoVariavelExcluir} onOpenChange={() => setCustoVariavelExcluir(null)}>
        <AlertDialogContent className="bg-card">
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir lançamento?</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir "{custoVariavelExcluir ? formatarNomeExibicao(custoVariavelExcluir.nome) : ''}" ({custoVariavelExcluir ? formatarMoeda(Number(custoVariavelExcluir.valor)) : ''})? Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => { if (custoVariavelExcluir) { removerVariavel(custoVariavelExcluir.id); setCustoVariavelExcluir(null); } }}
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

function CustoFixoItem({ custo, destacado = false, trabalhaEmCasa, onToggle, onUpdate, onRemove, onUpdateCompartilhado }: {
  custo: any;
  destacado?: boolean;
  trabalhaEmCasa: boolean;
  onToggle: (checked: boolean) => void;
  onUpdate: (id: string, valor: number) => void;
  onRemove: () => void;
  onUpdateCompartilhado: (compartilhado: boolean, percentual: number) => void;
}) {
  const [valor, setValor] = useState(Number(custo.valor));
  const debouncedValor = useDebounce(valor, 600);
  const isCompartilhado = custo.compartilhado || false;
  const percentualNegocio = Number(custo.percentual_negocio || 100);

  const sugestao = SUGESTOES_PERCENTUAL[custo.nome];

  useEffect(() => {
    setValor(Number(custo.valor));
  }, [custo.valor]);

  useEffect(() => {
    if (debouncedValor !== Number(custo.valor)) {
      onUpdate(custo.id, debouncedValor);
    }
  }, [debouncedValor, custo.id, custo.valor, onUpdate]);

  return (
    <div className={cn('p-3 bg-muted/30 rounded-lg space-y-2', destacado && classeItemDestacado)}>
      <div className="flex items-center gap-3">
        <div className="flex flex-col items-center justify-center gap-1">
          <Switch checked={custo.ativo} onCheckedChange={onToggle} />
          <span className="text-[9px] text-muted-foreground leading-none">
            Inclui no cálculo
          </span>
        </div>
        <span className={`flex-1 text-sm ${!custo.ativo && 'text-muted-foreground line-through'}`}>
          {formatarNomeExibicao(custo.nome)}
        </span>
        <InputMoeda value={valor} onChange={setValor} className="w-32 bg-background" disabled={!custo.ativo} />
        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={onRemove}>
          <Trash2 size={16} />
        </Button>
      </div>
      
      {trabalhaEmCasa && custo.ativo && (
        <div className="pl-10 space-y-2">
          <div className="flex items-center gap-2">
            <Switch
              checked={isCompartilhado}
              onCheckedChange={(checked) => {
                const defaultPercent = sugestao?.padrao || 50;
                onUpdateCompartilhado(checked, checked ? defaultPercent : 100);
              }}
            />
            <span className="text-xs text-muted-foreground">Uso compartilhado com a residência</span>
          </div>
          <p className="text-[11px] text-muted-foreground pl-10">
            Informe apenas a porcentagem realmente utilizada pelo negócio.
          </p>
          {isCompartilhado && (
            <div className="flex items-center gap-2">
              <Input
                type="number"
                value={percentualNegocio}
                onChange={(e) => onUpdateCompartilhado(true, Number(e.target.value))}
                className="w-20 bg-background text-sm"
                min={1}
                max={100}
              />
              <span className="text-xs text-muted-foreground">% para o negócio</span>
              {sugestao && (
                <span className="text-xs text-muted-foreground">(ref: {sugestao.min}% a {sugestao.max}%)</span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function CustoVariavelItem({ custo, destacado = false, onUpdate, onUpdateData, onUpdateCategoria, onRemove }: {
  custo: any;
  destacado?: boolean;
  onUpdate: (id: string, valor: number) => void;
  onUpdateData: (data: string) => void;
  onUpdateCategoria: (categoria: CategoriaDespesaVariavelLegado) => void;
  onRemove: () => void;
}) {
  const [valor, setValor] = useState(Number(custo.valor));
  const [editando, setEditando] = useState(false);
  const debouncedValor = useDebounce(valor, 600);
  const categoriaRotulo = rotuloCategoriaDespesaVariavel(custo.categoria);

  useEffect(() => {
    setValor(Number(custo.valor));
  }, [custo.valor]);

  useEffect(() => {
    if (debouncedValor !== Number(custo.valor)) {
      onUpdate(custo.id, debouncedValor);
    }
  }, [debouncedValor, custo.id, custo.valor, onUpdate]);

  return (
    <div className={cn('p-3 bg-muted/30 rounded-lg space-y-2', destacado && classeItemDestacado)}>
      <div className="flex items-center gap-3">
        <div className="flex-1 min-w-0">
          <span className="text-sm font-medium">{custo.nome}</span>
          {categoriaRotulo && (
            <p className="text-[10px] text-muted-foreground mt-0.5 truncate">{categoriaRotulo}</p>
          )}
          {custo.data_lancamento && (
            <p className="text-[10px] text-muted-foreground mt-0.5">
              {format(parseISO(custo.data_lancamento), "dd/MM/yyyy")}
            </p>
          )}
        </div>
        <span className={`text-sm font-semibold whitespace-nowrap px-2 py-0.5 rounded border ${badgeSemantico.neutral}`}>
          {formatarMoeda(Number(custo.valor))}
        </span>
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setEditando(!editando)}>
          {editando ? <ChevronUp size={16} /> : <Pencil size={16} />}
        </Button>
        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={onRemove}>
          <Trash2 size={16} />
        </Button>
      </div>
      {editando && (
        <div className="pl-0 space-y-3 pt-2 border-t border-border/50">
          <div className="space-y-2">
            <span className="text-xs text-muted-foreground">Categoria:</span>
            <Select
              value={custo.categoria ?? ''}
              onValueChange={(value) => {
                if (isCategoriaDespesaVariavelLegado(value)) {
                  onUpdateCategoria(value);
                }
              }}
            >
              <SelectTrigger className="bg-background h-8 text-xs">
                <SelectValue placeholder="Selecione uma categoria" />
              </SelectTrigger>
              <SelectContent className="bg-popover border shadow-lg">
                {CATEGORIAS_DESPESA_VARIAVEL.map((categoria) => (
                  <SelectItem key={categoria.id} value={categoria.id} className="text-xs">
                    {categoria.rotulo}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <span className="text-xs text-muted-foreground">Valor:</span>
            <InputMoeda value={valor} onChange={setValor} className="w-40 bg-background mt-1" />
          </div>
          <div>
            <span className="text-xs text-muted-foreground">Data da compra:</span>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className="ml-2 h-7 text-xs">
                  <CalendarIcon size={12} className="mr-1" />
                  {custo.data_lancamento ? format(parseISO(custo.data_lancamento), "dd/MM/yyyy") : "Selecionar"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={custo.data_lancamento ? parseISO(custo.data_lancamento) : undefined}
                  onSelect={(d) => d && onUpdateData(format(d, 'yyyy-MM-dd'))}
                  initialFocus
                  className="p-3 pointer-events-auto"
                  locale={ptBR}
                />
              </PopoverContent>
            </Popover>
          </div>
        </div>
      )}
    </div>
  );
}
