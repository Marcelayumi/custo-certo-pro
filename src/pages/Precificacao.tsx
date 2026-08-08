import { useState, useMemo, useEffect, useLayoutEffect, useCallback, useRef } from 'react';
import { Info, Save, Check, Sparkles, Package, ArrowDown, AlertTriangle } from 'lucide-react';
import { AssistenteInteligente } from '@/components/precificacao/assistente/AssistenteInteligente';
import { ProgressoPortfolioPrecificacao } from '@/components/precificacao/assistente/ProgressoPortfolioPrecificacao';
import { CentralImpactoCard, ImpactoConcluidoCard } from '@/components/precificacao/assistente/CentralImpactoCard';
import { ModalDetalhesImpacto } from '@/components/precificacao/assistente/ModalDetalhesImpacto';
import { SecaoMaoDeObra } from '@/components/precificacao/SecaoMaoDeObra';
import { SecaoPrecificacaoPorCanal } from '@/components/precificacao/SecaoPrecificacaoPorCanal';
import { EditorPrecificacaoShell } from '@/components/precificacao/EditorPrecificacaoShell';
import { ExecucaoPrecificacao, type NavegacaoIndicadorLista } from '@/components/precificacao/PainelAtencaoPrecificacao';
import { EditorFichaTecnicaDialog } from '@/components/ficha-tecnica/EditorFichaTecnicaDialog';
import {
  AvisoImportantePrecificacao,
  FeedbackPrecificacao,
} from '@/components/precificacao/FeedbackPrecificacao';
import { useProductCatalog } from '@/hooks/useProductCatalog';
import { useProductHealth } from '@/hooks/useProductHealth';
import { useProdutosCanalConfigurado } from '@/hooks/useProdutosCanalConfigurado';
import { loadProductTaxasSimuladas, mergeTaxasSimulacao, useProductTaxasCatalogo } from '@/hooks/useProductTaxas';
import { useCustosFixos } from '@/hooks/useCustos';
import { useConfiguracoesNegocio } from '@/hooks/useConfiguracoesNegocio';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageLoadingSkeleton } from '@/components/ui/PageLoadingSkeleton';
import { InputMoeda } from '@/components/ui/InputMoeda';
import { Input } from '@/components/ui/input';
import { TooltipAjuda, type ConteudoTooltipAjuda } from '@/components/ui/TooltipAjuda';
import { formatarMoeda, formatarNomeExibicao, formatarPorcentagem, getTipoProdutoLabel } from '@/lib/formatters';
import { useMaoDeObraNegocio } from '@/hooks/useMaoDeObraNegocio';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { PRECIFICACAO_PRODUTO_QUERY } from '@/lib/navigation/precificacao';
import { useGuiaNavegacaoContextual } from '@/hooks/useGuiaNavegacaoContextual';
import { PopoverOrientacaoGuia } from '@/components/navigation/PopoverOrientacaoGuia';
import { Badge } from '@/components/ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { atualizarPayloadApiFromForm, atualizarPreferenciaCustoFixoPayload, type ProdutoListItem } from '@/lib/api/productMappers';
import { updateProduct } from '@/services/api/productService';
import { productsApiQueryKey } from '@/lib/products/queryKeys';
import { produtoPrecosCanalPorProdutoQueryKey } from '@/lib/canais/queryKeys';
import { invalidarCachesCanaisVenda } from '@/lib/canais/invalidarCacheCanais';
import { useTenantId } from '@/lib/auth/tenantScope';
import {
  construirAlertaImpactoPrecificacao,
  escutarAtualizacoesRegistroImpacto,
  marcarProdutoImpactoRevisado,
} from '@/lib/precificacao/eventosImpactoPrecificacao';
import {
  acaoParaFiltro,
  construirAssistentePrecificacao,
  type AcaoAssistenteTipo,
} from '@/lib/precificacao/assistentePrecificacao';
import { carregarCustoNaoDeterminadoSessao } from '@/lib/importacao/assistente/custoNaoDeterminadoSessao';
import {
  calcularCustosUnitariosComerciais,
  custoFixoRateadoPorUnidade,
  tempoProducaoMinutos,
  totalCustosFixosEfetivo,
} from '@/lib/precificacao/custoUnitarioComercial';
import {
  calcularPrecoPorMargemLiquida,
  arredondarValorMonetario,
  margemLiquidaValida,
} from '@/lib/precificacao/calcularPrecoPorMargem';
import {
  AJUDA_MARGEM,
  AJUDA_MARKUP,
} from '@/lib/ajuda/conteudosIndicadoresPrecificacao';
import {
  calcularResumoPrecificacao,
  calcularProgressoPortfolioVenda,
  obterProdutosPorFiltroIndicador,
  agruparProdutosPrecificacaoPorCategoria,
  PENDENCIA_ASSISTENTE_PARA_FILTRO,
  SECOES_CATEGORIA_PRECIFICACAO,
  idElementoProdutoPrecificacao,
  idElementoSecaoCategoriaPrecificacao,
  ID_SECAO_PRECIFICACAO_CANAL,
  prioridadePrecificacao,
  semanticoDoFiltroIndicador,
  produtoTemFicha,
  rotuloTempoPreparoCatalogo,
  type FiltroPrecificacao,
  type NavegacaoAssistentePendencia,
  type PendenciaAssistentePrecificacao,
  type ProdutoPainelPrecificacao,
} from '@/lib/precificacao/painelPrecificacao';
import {
  ComoCustosFixosDistribuidosCollapsible,
  InsightCustoFixoElevado,
  LinhaComposicaoCusto,
  PopoverInfoParcelaCustoFixo,
} from '@/components/custos/CustoFixoRateioUx';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

const badgeSemantico = {
  positive: 'bg-positive-surface text-positive-surface-foreground border-positive-surface-foreground/30',
  attention: 'bg-attention-surface text-attention-surface-foreground border-attention-surface-foreground/30',
  neutral: 'bg-neutral-surface text-neutral-surface-foreground border-neutral-surface-foreground/30',
  critical: 'bg-critical-surface text-critical-surface-foreground border-critical-surface-foreground/30',
} as const;

const MARGEM_SAUDAVEL = 10;
const MARGEM_RECOMENDADA_PADRAO = 40;
const DURACAO_FADE_DESTAQUE_PENDENCIA_MS = 250;

const ACAO_PARA_PENDENCIA_ASSISTENTE: Partial<
  Record<AcaoAssistenteTipo, PendenciaAssistentePrecificacao>
> = {
  'filtrar-sem-ficha': 'sem-ficha',
  'filtrar-sem-preco': 'sem-preco',
  'filtrar-prejuizo': 'prejuizo',
  'filtrar-margem-baixa': 'margem-baixa',
  'filtrar-custo-desatualizado': 'custo-desatualizado',
  'ir-fichas': 'sem-tempo',
};

function zerarScrollPagina(): void {
  if (typeof window === 'undefined') return;
  window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;
}

const classesRaizPrecificacao = 'space-y-6 animate-fade-in [overflow-anchor:none]';

function getProdutoContexto(produto: ProdutoListItem): string {
  switch (produto.tipo) {
    case 'preparo':
      return 'Base para Produção • Utilizada em outras fichas';
    case 'revenda':
      return 'Produto para Revenda • Vendido por unidade';
    case 'receita':
      return `Produto • Rendimento de ${produto.rendimento || 1} unidades`;
    case 'unitario':
      return 'Produto • Vendido ao cliente';
    default:
      return getTipoProdutoLabel(produto.tipo);
  }
}

function ItemBasePreco({
  incluido,
  label,
  motivoNeutro = 'não configurada',
}: {
  incluido: boolean;
  label: string;
  motivoNeutro?: string;
}) {
  if (incluido) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-foreground">
        <Check size={12} className="text-positive-surface-foreground shrink-0" />
        {label}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground whitespace-nowrap">
      <span className="shrink-0">—</span>
      {label}
      <span className="text-muted-foreground/80">({motivoNeutro})</span>
    </span>
  );
}

function CardConsultivo({
  titulo,
  valor,
  sub,
  semantico = 'neutral',
  ajuda,
}: {
  titulo: string;
  valor: string;
  sub?: string;
  semantico?: keyof typeof badgeSemantico;
  ajuda?: ConteudoTooltipAjuda;
}) {
  return (
    <div className={`rounded-lg border p-3 overflow-visible ${badgeSemantico[semantico]}`}>
      <div className="flex items-center gap-1 overflow-visible">
        <p className="text-xs text-muted-foreground">{titulo}</p>
        {ajuda ? <TooltipAjuda {...ajuda} /> : null}
      </div>
      <p className="text-lg font-bold mt-0.5">{valor}</p>
      {sub && <p className="text-[11px] text-muted-foreground mt-0.5">{sub}</p>}
    </div>
  );
}

function getSaudeMargem(percentual: number): {
  label: string;
  semantico: keyof typeof badgeSemantico;
} {
  if (percentual < 25) return { label: 'Crítico', semantico: 'critical' };
  if (percentual < 35) return { label: 'Aceitável', semantico: 'attention' };
  if (percentual <= 50) return { label: 'Saudável', semantico: 'positive' };
  return { label: 'Excelente', semantico: 'neutral' };
}

const SAUDE_MARGEM_RECOMENDADA = getSaudeMargem(MARGEM_RECOMENDADA_PADRAO);

function produtoUtilizaPrecoPersonalizado(precoVenda: number, precoRecomendado: number): boolean {
  if (precoVenda <= 0 || precoRecomendado <= 0) return false;
  return Math.abs(precoVenda - precoRecomendado) >= 0.01;
}

interface TaxaSimulada {
  nome: string;
  tipo: string;
  valorOriginal: number;
  valorSimulado: number;
}

export default function Precificacao() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const tenantId = useTenantId();
  const {
    produtos,
    fichas,
    isLoading: loadingCatalog,
  } = useProductCatalog('precificacao');
  const { data: taxasVendaApi = [] } = useProductTaxasCatalogo();
  const { custosFixos } = useCustosFixos();
  const {
    config,
    salarioProducao,
    diasProducaoMes,
    horasProducaoDia,
    volumeMensalEstimado,
    trabalhaEmCasa,
    isConfigLoaded,
  } = useConfiguracoesNegocio();

  const negocioId = config?.id ?? '';

  const [maoObraAberta, setMaoObraAberta] = useState(false);
  const [salvandoPreco, setSalvandoPreco] = useState(false);
  const [busca, setBusca] = useState('');
  const [navegacaoLista, setNavegacaoLista] = useState<NavegacaoIndicadorLista | null>(null);
  const [navegacaoAssistente, setNavegacaoAssistente] = useState<NavegacaoAssistentePendencia | null>(
    null,
  );
  const [produtosFlashSucesso, setProdutosFlashSucesso] = useState<Set<string>>(() => new Set());
  const [produtosDestaqueSaindo, setProdutosDestaqueSaindo] = useState<Set<string>>(() => new Set());
  const [fichaDialogAberto, setFichaDialogAberto] = useState(false);
  const [fichaDialogProdutoId, setFichaDialogProdutoId] = useState('');
  const [modalImpactoAberto, setModalImpactoAberto] = useState(false);
  const [impactoVersao, setImpactoVersao] = useState(0);
  const [revisaoImpactoEventoId, setRevisaoImpactoEventoId] = useState<string | null>(null);
  const [impactoRevisaoIniciada, setImpactoRevisaoIniciada] = useState(false);
  const [impactoCardRecolhido, setImpactoCardRecolhido] = useState(false);
  const [impactoConcluidoVisivel, setImpactoConcluidoVisivel] = useState(false);
  const ingredienteImpactoRef = useRef('');
  const scrollUsuarioSolicitadoRef = useRef(false);
  const impactoAncoradoTopoRef = useRef<string | null>(null);

  const [produtoSelecionadoId, setProdutoSelecionadoId] = useState<string>('');
  const [editorAberto, setEditorAberto] = useState(false);
  const [precoSimulado, setPrecoSimulado] = useState<number>(0);
  const [margemDesejada, setMargemDesejada] = useState<number>(0);
  const [taxasSimuladas, setTaxasSimuladas] = useState<TaxaSimulada[]>([]);
  const [composicaoCustoAberta, setComposicaoCustoAberta] = useState(false);
  const [personalizacaoAberta, setPersonalizacaoAberta] = useState(false);
  const [precificacaoCanalAberta, setPrecificacaoCanalAberta] = useState(false);
  const personalizacaoInicializadaRef = useRef<string | null>(null);
  const focoCanalAoAbrirRef = useRef(false);
  const secaoPrecificacaoCanalRef = useRef<HTMLDivElement>(null);
  const campoPersonalizacaoOrigemRef = useRef<'preco' | 'margem'>('preco');
  const custoTaxasSyncKeyRef = useRef('');
  const [incluirCustoFixo, setIncluirCustoFixo] = useState(false);
  const [salvandoPreferenciaCustoFixo, setSalvandoPreferenciaCustoFixo] = useState(false);
  const listaProdutosRef = useRef<HTMLDivElement>(null);
  const secaoListaRef = useRef<HTMLDivElement>(null);
  const maoObraRef = useRef<HTMLDivElement>(null);
  const assistenteRef = useRef<HTMLDivElement>(null);
  const produtoUrlAplicado = useRef<string | null>(null);
  const produtosContextoDashboardRef = useRef<string[]>([]);
  const [mensagemContextoAssistente, setMensagemContextoAssistente] = useState<string | null>(null);
  const [pendenciaDestacadaAssistente, setPendenciaDestacadaAssistente] =
    useState<PendenciaAssistentePrecificacao | null>(null);

  const guiaDashboardPrejuizo = useGuiaNavegacaoContextual({
    destino: 'precificacao',
    focosAceitos: ['assistente-prejuizo'],
    aceitarFocoSemPayload: true,
    onAtivar: (contexto) => {
      produtosContextoDashboardRef.current = contexto?.produtoIds ?? [];
      setMensagemContextoAssistente(
        contexto?.mensagemContexto ??
          'Prioridade atual: corrigir produtos com prejuízo.',
      );
      setPendenciaDestacadaAssistente('prejuizo');
    },
  });
  
  const custoFixoPorUnidade = useMemo(
    () => custoFixoRateadoPorUnidade(custosFixos, volumeMensalEstimado, trabalhaEmCasa),
    [custosFixos, volumeMensalEstimado, trabalhaEmCasa],
  );

  const totalCustosFixosEfetivoValor = useMemo(
    () => totalCustosFixosEfetivo(custosFixos, trabalhaEmCasa),
    [custosFixos, trabalhaEmCasa],
  );

  const maoDeObra = useMaoDeObraNegocio({
    negocioId,
    salarioProducao,
    diasProducaoMes,
    horasProducaoDia,
    isConfigLoaded,
    onImpactoRegistrado: () => setImpactoVersao((valor) => valor + 1),
    onSalvoPeloUsuario: () => setMaoObraAberta(false),
  });
  const {
    participantes,
    diasInput,
    horasInput,
    totalEquipe,
    totalParticipantes,
    configurada: maoObraConfigurada,
    horasMensais,
    custoHora: custoHoraCalc,
    custoMinuto: custoMinutoCalc,
  } = maoDeObra;

  const { porProdutoId: saudePorProduto, report: productHealthReport } = useProductHealth(
    produtos,
    fichas,
    null,
    false,
    custoMinutoCalc,
  );

  const produtosPainel = useMemo<ProdutoPainelPrecificacao[]>(
    () =>
      produtos.map((produto) => {
        const temFicha = produtoTemFicha(produto, fichas);
        const saude = saudePorProduto.get(produto.id);
        return {
          ...produto,
          temFicha,
          prioridade: prioridadePrecificacao(produto, temFicha, saude),
        };
      }),
    [produtos, fichas, saudePorProduto],
  );

  const resumoPrecificacao = useMemo(
    () => calcularResumoPrecificacao(produtosPainel, saudePorProduto, fichas),
    [produtosPainel, saudePorProduto, fichas],
  );

  const produtosFiltrados = useMemo(() => {
    const termo = busca.toLowerCase().trim();
    if (!termo) return produtosPainel;
    return produtosPainel.filter((produto) =>
      produto.nome.toLowerCase().includes(termo),
    );
  }, [produtosPainel, busca]);

  const canaisConfiguradosPorProduto = useProdutosCanalConfigurado(produtosPainel);

  const alertaImpacto = useMemo(
    () =>
      construirAlertaImpactoPrecificacao({
        tenantId: tenantId ?? undefined,
        saudePorProduto,
      }),
    [tenantId, saudePorProduto, impactoVersao],
  );

  useEffect(() => escutarAtualizacoesRegistroImpacto(() => setImpactoVersao((v) => v + 1)), []);

  const deveAncorarTopoAutomaticamente = useCallback(() => {
    return (
      !scrollUsuarioSolicitadoRef.current &&
      !revisaoImpactoEventoId &&
      !impactoRevisaoIniciada
    );
  }, [revisaoImpactoEventoId, impactoRevisaoIniciada]);

  useLayoutEffect(() => {
    const restauracaoAnterior = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    zerarScrollPagina();
    return () => {
      window.history.scrollRestoration = restauracaoAnterior;
    };
  }, []);

  useLayoutEffect(() => {
    if (loadingCatalog || !deveAncorarTopoAutomaticamente()) return;
    zerarScrollPagina();
  }, [loadingCatalog, deveAncorarTopoAutomaticamente]);

  useLayoutEffect(() => {
    if (!alertaImpacto || !deveAncorarTopoAutomaticamente()) return;
    if (impactoAncoradoTopoRef.current === alertaImpacto.eventoId) return;
    impactoAncoradoTopoRef.current = alertaImpacto.eventoId;
    zerarScrollPagina();
  }, [alertaImpacto, deveAncorarTopoAutomaticamente]);

  useEffect(() => {
    if (alertaImpacto) {
      ingredienteImpactoRef.current = alertaImpacto.ingredienteAlterado;
    }
  }, [alertaImpacto]);

  useEffect(() => {
    if (alertaImpacto) return;
    if (!revisaoImpactoEventoId || impactoConcluidoVisivel) return;

    setImpactoConcluidoVisivel(true);
    setNavegacaoLista(null);
    const timer = window.setTimeout(() => {
      setImpactoConcluidoVisivel(false);
      setRevisaoImpactoEventoId(null);
      setImpactoRevisaoIniciada(false);
      setImpactoCardRecolhido(false);
    }, 2800);
    return () => window.clearTimeout(timer);
  }, [alertaImpacto, revisaoImpactoEventoId, impactoConcluidoVisivel]);

  const produtosCustoNaoDeterminado = useMemo(() => {
    const daSessao = carregarCustoNaoDeterminadoSessao();
    if (daSessao.length === 0) return [];
    // Cruza com catálogo atual (nome ou id)
    return daSessao
      .map((item) => {
        const produto =
          produtos.find((p) => p.id === item.id) ||
          produtos.find(
            (p) => p.nome.toLowerCase() === item.nome.toLowerCase(),
          );
        if (!produto) {
          return { id: item.id, nome: item.nome, nomeItem: item.nomeItem };
        }
        return { id: produto.id, nome: produto.nome, nomeItem: item.nomeItem };
      });
  }, [produtos]);

  const assistente = useMemo(
    () =>
      construirAssistentePrecificacao({
        produtos,
        produtosPainel,
        saudePorProduto,
        report: productHealthReport,
        fichas,
        possuiEventoImpactoAtivo: !!alertaImpacto,
        produtosCustoNaoDeterminado,
      }),
    [
      produtos,
      produtosPainel,
      saudePorProduto,
      productHealthReport,
      fichas,
      alertaImpacto,
      produtosCustoNaoDeterminado,
    ],
  );

  const rotuloTempoPreparo = useMemo(
    () => rotuloTempoPreparoCatalogo(produtos, fichas),
    [produtos, fichas],
  );

  const progressoPortfolio = useMemo(
    () => calcularProgressoPortfolioVenda(produtosPainel),
    [produtosPainel],
  );

  const todosVendidosSemFicha =
    resumoPrecificacao.cadastrados > 0 && resumoPrecificacao.semFicha === resumoPrecificacao.cadastrados;

  const produtoSelecionado = useMemo(() => {
    return produtos.find(p => p.id === produtoSelecionadoId);
  }, [produtos, produtoSelecionadoId]);

  const fichaTecnica = useMemo(() => 
    fichas.find(f => f.produto_id === produtoSelecionadoId),
    [fichas, produtoSelecionadoId]
  );

  const isRevenda = produtoSelecionado?.tipo === 'revenda';
  const isPreparo = produtoSelecionado?.tipo === 'preparo';

  const aplicarTaxasAoProduto = async (produtoId: string) => {
    try {
      const vinculadas = await loadProductTaxasSimuladas(produtoId);
      setTaxasSimuladas(mergeTaxasSimulacao(vinculadas, taxasVendaApi));
    } catch {
      setTaxasSimuladas(mergeTaxasSimulacao([], taxasVendaApi));
    }
  };

  const fecharEditor = useCallback(() => {
    setEditorAberto(false);
    setProdutoSelecionadoId('');
    setComposicaoCustoAberta(false);
    setPersonalizacaoAberta(false);
    setPrecificacaoCanalAberta(false);
    setMargemDesejada(0);
    campoPersonalizacaoOrigemRef.current = 'preco';
    custoTaxasSyncKeyRef.current = '';
    focoCanalAoAbrirRef.current = false;
    personalizacaoInicializadaRef.current = null;
    if (searchParams.has(PRECIFICACAO_PRODUTO_QUERY)) {
      const next = new URLSearchParams(searchParams);
      next.delete(PRECIFICACAO_PRODUTO_QUERY);
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const handleProdutoChange = useCallback((id: string, opcoes?: { focoCanal?: boolean }) => {
    setProdutoSelecionadoId(id);
    const produto = produtos.find((p) => p.id === id);

    if (produto) {
      setPrecoSimulado(Number(produto.preco_venda));
      setMargemDesejada(0);
      campoPersonalizacaoOrigemRef.current = 'preco';
      custoTaxasSyncKeyRef.current = '';
      setIncluirCustoFixo(Boolean(produto.incluir_custo_fixo));
      setComposicaoCustoAberta(false);
      setPersonalizacaoAberta(false);
      setPrecificacaoCanalAberta(Boolean(opcoes?.focoCanal));
      focoCanalAoAbrirRef.current = Boolean(opcoes?.focoCanal);
      if (opcoes?.focoCanal) {
        personalizacaoInicializadaRef.current = produto.id;
      } else {
        personalizacaoInicializadaRef.current = null;
      }
      void aplicarTaxasAoProduto(id);
    }
  }, [produtos, taxasVendaApi]);

  const handleIncluirCustoFixoChange = useCallback(
    async (marcado: boolean) => {
      if (!produtoSelecionado || isPreparo || salvandoPreferenciaCustoFixo) return;

      const valorAnterior = incluirCustoFixo;
      setIncluirCustoFixo(marcado);
      setSalvandoPreferenciaCustoFixo(true);

      try {
        await updateProduct(
          produtoSelecionado.id,
          atualizarPreferenciaCustoFixoPayload(produtoSelecionado as ProdutoListItem, marcado),
        );
        if (tenantId) {
          await queryClient.invalidateQueries({ queryKey: productsApiQueryKey(tenantId) });
        }
        toast.success('Preferência de cálculo atualizada.');
      } catch {
        setIncluirCustoFixo(valorAnterior);
        toast.error('Não foi possível salvar a preferência. Tente novamente.');
      } finally {
        setSalvandoPreferenciaCustoFixo(false);
      }
    },
    [
      produtoSelecionado,
      isPreparo,
      salvandoPreferenciaCustoFixo,
      incluirCustoFixo,
      tenantId,
      queryClient,
    ],
  );

  useEffect(() => {
    if (!produtoSelecionado) return;
    setIncluirCustoFixo(Boolean(produtoSelecionado.incluir_custo_fixo));
  }, [produtoSelecionado?.id, produtoSelecionado?.incluir_custo_fixo]);

  const abrirEditor = useCallback(
    (id: string, opcoes?: { focoCanal?: boolean }) => {
      handleProdutoChange(id, opcoes);
      setEditorAberto(true);
    },
    [handleProdutoChange],
  );

  const selecionarProduto = useCallback(
    (id: string) => {
      abrirEditor(id);
    },
    [abrirEditor],
  );

  const abrirPrecosCanal = useCallback(
    (id: string) => {
      abrirEditor(id, { focoCanal: true });
    },
    [abrirEditor],
  );

  useEffect(() => {
    if (!editorAberto || !focoCanalAoAbrirRef.current || !precificacaoCanalAberta) return;

    const timer = window.setTimeout(() => {
      secaoPrecificacaoCanalRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
      focoCanalAoAbrirRef.current = false;
    }, 200);

    return () => window.clearTimeout(timer);
  }, [editorAberto, produtoSelecionadoId, precificacaoCanalAberta]);

  const removerDestaqueProdutoRevisado = useCallback((produtoId: string) => {
    setProdutosDestaqueSaindo((prev) => {
      const next = new Set(prev);
      next.add(produtoId);
      return next;
    });

    window.setTimeout(() => {
      setNavegacaoLista((prev) => {
        if (!prev) return null;
        const restantes = prev.produtoIds.filter((id) => id !== produtoId);
        if (restantes.length === 0) return null;
        return { ...prev, sequencia: Date.now(), produtoIds: restantes };
      });
      setProdutosDestaqueSaindo((prev) => {
        const next = new Set(prev);
        next.delete(produtoId);
        return next;
      });
    }, DURACAO_FADE_DESTAQUE_PENDENCIA_MS);
  }, []);

  const abrirFichaNoProduto = useCallback((produtoId: string) => {
    setFichaDialogProdutoId(produtoId);
    setFichaDialogAberto(true);
  }, []);

  const resolverPrimeiraFichaPendente = useCallback(() => {
    const primeiro = produtosPainel.find((p) => p.tipo !== 'revenda' && !p.temFicha);
    if (primeiro) {
      abrirFichaNoProduto(primeiro.id);
      return;
    }
    navigate('/fichas-tecnicas');
  }, [produtosPainel, abrirFichaNoProduto, navigate]);

  const scrollParaLista = useCallback(() => {
    window.setTimeout(() => {
      secaoListaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  }, []);

  const navegarParaProdutosLista = useCallback(
    (
      produtoIds: string[],
      semantico: 'attention' | 'positive' | 'neutral' | 'critical' = 'attention',
      opcoes?: { rolar?: boolean; expandirDestacados?: boolean },
    ) => {
      if (produtoIds.length === 0) return;

      const idsDestaque = new Set(produtoIds);
      const porCategoria = agruparProdutosPrecificacaoPorCategoria(produtosPainel);
      const categoriasAbertas = SECOES_CATEGORIA_PRECIFICACAO.filter((secao) =>
        porCategoria[secao.chave].some((produto) => idsDestaque.has(produto.id)),
      ).map((secao) => secao.chave);

      setNavegacaoLista({
        sequencia: Date.now(),
        produtoIds,
        categoriasAbertas,
        semantico,
        expandirProdutosDestacados: opcoes?.expandirDestacados ?? false,
      });

      const deveRolar = opcoes?.rolar ?? scrollUsuarioSolicitadoRef.current;
      if (!deveRolar) return;

      scrollParaLista();

      window.setTimeout(() => {
        const primeiroId = produtoIds[0];
        if (!primeiroId) return;

        const categoria = SECOES_CATEGORIA_PRECIFICACAO.find((secao) =>
          porCategoria[secao.chave].some((produto) => produto.id === primeiroId),
        );

        if (categoria) {
          document
            .getElementById(idElementoSecaoCategoriaPrecificacao(categoria.chave))
            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }

        window.setTimeout(() => {
          document
            .getElementById(idElementoProdutoPrecificacao(primeiroId))
            ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, categoria ? 420 : 160);
      }, 320);

      scrollUsuarioSolicitadoRef.current = false;
    },
    [produtosPainel, scrollParaLista],
  );

  const navegarPorIndicador = useCallback(
    (
      filtro: FiltroPrecificacao,
      opcoes?: { rolar?: boolean; expandirDestacados?: boolean },
    ) => {
      const correspondentes = obterProdutosPorFiltroIndicador(
        produtosPainel,
        filtro,
        saudePorProduto,
        fichas,
      );
      const produtoIds = correspondentes.map((produto) => produto.id);
      navegarParaProdutosLista(produtoIds, semanticoDoFiltroIndicador(filtro), {
        rolar: opcoes?.rolar ?? scrollUsuarioSolicitadoRef.current,
        expandirDestacados: opcoes?.expandirDestacados ?? false,
      });
    },
    [produtosPainel, saudePorProduto, fichas, navegarParaProdutosLista],
  );

  const navegarResolucaoPendencia = useCallback(
    (
      filtro: FiltroPrecificacao,
      opcoes?: { acao?: AcaoAssistenteTipo; pendencia?: PendenciaAssistentePrecificacao },
    ) => {
      const pendencia =
        opcoes?.pendencia ??
        (opcoes?.acao ? ACAO_PARA_PENDENCIA_ASSISTENTE[opcoes.acao] : undefined);
      if (pendencia) {
        setNavegacaoAssistente({ pendencia, sequencia: Date.now() });
      }
      scrollUsuarioSolicitadoRef.current = true;
      navegarPorIndicador(filtro, { rolar: true, expandirDestacados: true });
    },
    [navegarPorIndicador],
  );

  useEffect(() => {
    if (guiaDashboardPrejuizo.tick === 0 || loadingCatalog) return;

    const pendenciaPrioritaria: PendenciaAssistentePrecificacao =
      assistente.resumo.comPrejuizo > 0
        ? 'prejuizo'
        : assistente.resumo.margemBaixa > 0
          ? 'margem-baixa'
          : 'prejuizo';
    setPendenciaDestacadaAssistente(pendenciaPrioritaria);

    const timer = window.setTimeout(() => {
      assistenteRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });

      const ids = produtosContextoDashboardRef.current;
      if (ids.length > 0) {
        scrollUsuarioSolicitadoRef.current = false;
        navegarParaProdutosLista(ids, 'attention', {
          rolar: false,
          expandirDestacados: false,
        });
      }
    }, 120);

    const limparContexto = window.setTimeout(() => {
      setMensagemContextoAssistente(null);
      setPendenciaDestacadaAssistente(null);
    }, 8000);

    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(limparContexto);
    };
  }, [
    guiaDashboardPrejuizo.tick,
    loadingCatalog,
    navegarParaProdutosLista,
    assistente.resumo.comPrejuizo,
    assistente.resumo.margemBaixa,
  ]);

  const dispararFlashProduto = useCallback((produtoId: string) => {
    setProdutosFlashSucesso(new Set([produtoId]));
    window.setTimeout(() => setProdutosFlashSucesso(new Set()), 500);
  }, []);

  const handleFichaSalva = useCallback(
    async (produtoId: string) => {
      removerDestaqueProdutoRevisado(produtoId);
      dispararFlashProduto(produtoId);
      if (tenantId) {
        await invalidarCachesCanaisVenda(queryClient, tenantId, produtoId);
      }
    },
    [removerDestaqueProdutoRevisado, dispararFlashProduto, tenantId, queryClient],
  );

  const concluirRevisaoProdutoImpacto = useCallback(
    (produtoId: string, mensagem: string) => {
      if (!tenantId) return;
      marcarProdutoImpactoRevisado(tenantId, produtoId);
      setImpactoVersao((v) => v + 1);
      removerDestaqueProdutoRevisado(produtoId);
      dispararFlashProduto(produtoId);
      toast.success(mensagem, { duration: 4000 });
      fecharEditor();
    },
    [tenantId, removerDestaqueProdutoRevisado, dispararFlashProduto, fecharEditor],
  );

  const handleRevisarImpacto = useCallback(() => {
    if (!alertaImpacto) return;
    setImpactoRevisaoIniciada(true);
    setImpactoCardRecolhido(false);
    const ids = alertaImpacto.produtoIdsPendentes;
    setRevisaoImpactoEventoId(alertaImpacto.eventoId);
    scrollUsuarioSolicitadoRef.current = true;
    navegarParaProdutosLista(ids, 'attention', { rolar: true });
  }, [alertaImpacto, navegarParaProdutosLista]);

  const handleAcaoAssistente = useCallback(
    (acao: AcaoAssistenteTipo, produtoId?: string) => {
      if (produtoId) {
        if (
          acao === 'ir-fichas' ||
          acao === 'filtrar-sem-ficha' ||
          acao === 'filtrar-custo-nao-determinado'
        ) {
          abrirFichaNoProduto(produtoId);
          return;
        }
        abrirEditor(produtoId);
        return;
      }

      if (acao === 'filtrar-custo-nao-determinado') {
        const ids = produtosCustoNaoDeterminado.map((p) => p.id);
        if (ids.length === 1) {
          abrirFichaNoProduto(ids[0]!);
          return;
        }
        if (ids.length > 0) {
          navegarParaProdutosLista(ids, 'attention', { rolar: true });
        }
        return;
      }

      if (acao === 'ir-ingredientes') {
        navigate('/ingredientes');
        return;
      }

      if (acao === 'revisar-portfolio') {
        scrollParaLista();
        return;
      }

      const filtro = acaoParaFiltro(acao);
      if (filtro) {
        navegarResolucaoPendencia(filtro, { acao });
        return;
      }
    },
    [abrirEditor, abrirFichaNoProduto, navigate, navegarResolucaoPendencia, navegarParaProdutosLista, produtosCustoNaoDeterminado, scrollParaLista],
  );

  useEffect(() => {
    const produtoId = searchParams.get(PRECIFICACAO_PRODUTO_QUERY);
    if (!produtoId || loadingCatalog) return;
    if (produtoUrlAplicado.current === produtoId) return;
    if (!produtos.some((produto) => produto.id === produtoId)) return;

    produtoUrlAplicado.current = produtoId;
    abrirEditor(produtoId);
  }, [loadingCatalog, searchParams, produtos, abrirEditor]);

  const custosUnitarios = useMemo(() => {
    if (!produtoSelecionado) {
      return {
        rendimentoComercial: 1,
        ingredientes: 0,
        embalagem: 0,
        maoDeObra: 0,
        custoDiretoTotal: 0,
      };
    }
    return calcularCustosUnitariosComerciais({
      produto: produtoSelecionado,
      ficha: fichaTecnica,
      custoMinutoTrabalho: custoMinutoCalc,
    });
  }, [produtoSelecionado, fichaTecnica, custoMinutoCalc]);

  const {
    rendimentoComercial: rendimentoComercialProduto,
    ingredientes: custoProducaoBase,
    embalagem: custoEmbalagem,
    maoDeObra: custoMaoDeObra,
    custoDiretoTotal: custoTotalProduto,
  } = custosUnitarios;

  const tempoProducaoMin = useMemo(() => {
    if (!produtoSelecionado || produtoSelecionado.tipo === 'revenda') return 0;
    return tempoProducaoMinutos(produtoSelecionado, fichaTecnica);
  }, [produtoSelecionado, fichaTecnica]);

  const taxasProduto = useMemo(() => {
    let totalPercentual = 0;
    let totalFixo = 0;
    taxasSimuladas.forEach(t => {
      if (t.tipo === 'percentual') totalPercentual += t.valorSimulado;
      else totalFixo += t.valorSimulado;
    });
    return { percentuais: totalPercentual, fixos: totalFixo, lista: taxasSimuladas };
  }, [taxasSimuladas]);

  const custoBasePrecificacao = useMemo(
    () => custoTotalProduto + (incluirCustoFixo ? custoFixoPorUnidade : 0),
    [custoTotalProduto, incluirCustoFixo, custoFixoPorUnidade],
  );

  const calcularPrecoComLucro = useCallback(
    (lucro: number) => {
      const custoMaisTaxasFixas = custoBasePrecificacao + lucro + taxasProduto.fixos;
      const divisor = 1 - taxasProduto.percentuais / 100;
      if (divisor <= 0) return custoMaisTaxasFixas * 2;
      return custoMaisTaxasFixas / divisor;
    },
    [custoBasePrecificacao, taxasProduto],
  );

  const precoSugerido = useMemo(() => {
    if (custoBasePrecificacao <= 0) return 0;
    const divisor = 1 - MARGEM_RECOMENDADA_PADRAO / 100 - taxasProduto.percentuais / 100;
    if (divisor <= 0) return 0;
    return arredondarValorMonetario((custoBasePrecificacao + taxasProduto.fixos) / divisor);
  }, [custoBasePrecificacao, taxasProduto.percentuais, taxasProduto.fixos]);

  const calcularIndicadoresPreco = useCallback(
    (preco: number) => {
      const valorTaxasPercentuais = (preco * taxasProduto.percentuais) / 100;
      const totalTaxas = valorTaxasPercentuais + taxasProduto.fixos;
      const lucroLiquido = preco - custoBasePrecificacao - totalTaxas;
      const margemLiquida = preco > 0 ? (lucroLiquido / preco) * 100 : 0;
      const markup = custoBasePrecificacao > 0 ? ((preco - custoBasePrecificacao) / custoBasePrecificacao) * 100 : 0;
      const percentualLucro = custoBasePrecificacao > 0 ? (lucroLiquido / custoBasePrecificacao) * 100 : 0;
      const retorno = percentualLucro;
      return { preco, lucroLiquido, margemLiquida, markup, percentualLucro, retorno, totalTaxas };
    },
    [custoBasePrecificacao, taxasProduto],
  );

  const arredondarMargemExibicao = useCallback(
    (margem: number) => Math.round(margem * 10) / 10,
    [],
  );

  const handlePrecoPersonalizadoChange = useCallback(
    (valor: number) => {
      campoPersonalizacaoOrigemRef.current = 'preco';
      setPrecoSimulado(valor);
      if (valor > 0 && custoBasePrecificacao > 0) {
        setMargemDesejada(arredondarMargemExibicao(calcularIndicadoresPreco(valor).margemLiquida));
      } else {
        setMargemDesejada(0);
      }
    },
    [custoBasePrecificacao, calcularIndicadoresPreco, arredondarMargemExibicao],
  );

  const handleMargemDesejadaChange = useCallback(
    (valor: number) => {
      campoPersonalizacaoOrigemRef.current = 'margem';
      setMargemDesejada(valor);
      if (!margemLiquidaValida(valor) || custoBasePrecificacao <= 0) return;
      const preco = calcularPrecoPorMargemLiquida(
        custoBasePrecificacao,
        taxasProduto.percentuais,
        taxasProduto.fixos,
        valor,
      );
      if (preco > 0) setPrecoSimulado(preco);
    },
    [custoBasePrecificacao, taxasProduto.percentuais, taxasProduto.fixos],
  );

  useEffect(() => {
    if (!editorAberto || !produtoSelecionado || custoBasePrecificacao <= 0) return;

    const syncKey = `${custoBasePrecificacao}|${taxasProduto.percentuais}|${taxasProduto.fixos}`;
    const custoTaxasAlterados = custoTaxasSyncKeyRef.current !== '' && custoTaxasSyncKeyRef.current !== syncKey;
    const primeiraCarga = custoTaxasSyncKeyRef.current === '';
    custoTaxasSyncKeyRef.current = syncKey;

    if (primeiraCarga) {
      if (precoSimulado > 0) {
        setMargemDesejada(
          arredondarMargemExibicao(calcularIndicadoresPreco(precoSimulado).margemLiquida),
        );
      }
      return;
    }

    if (!custoTaxasAlterados) return;

    if (campoPersonalizacaoOrigemRef.current === 'margem' && margemLiquidaValida(margemDesejada)) {
      const preco = calcularPrecoPorMargemLiquida(
        custoBasePrecificacao,
        taxasProduto.percentuais,
        taxasProduto.fixos,
        margemDesejada,
      );
      if (preco > 0) setPrecoSimulado(preco);
      return;
    }

    if (precoSimulado > 0) {
      setMargemDesejada(
        arredondarMargemExibicao(calcularIndicadoresPreco(precoSimulado).margemLiquida),
      );
    }
  }, [
    editorAberto,
    produtoSelecionado,
    custoBasePrecificacao,
    taxasProduto.percentuais,
    taxasProduto.fixos,
    precoSimulado,
    margemDesejada,
    calcularIndicadoresPreco,
    arredondarMargemExibicao,
  ]);

  const calculos = useMemo(() => {
    if (!produtoSelecionado || custoProducaoBase === 0) return null;

    const precoVendaAtualCalc = Number(produtoSelecionado.preco_venda);
    const precoAnalisado = precoSimulado > 0 ? precoSimulado : precoVendaAtualCalc;

    return {
      custoProducaoBase,
      custoMaoDeObra,
      custoEmbalagem,
      custoTotalProduto,
      custoBasePrecificacao,
      custoFixoPorUnidade,
      rendimentoComercial: rendimentoComercialProduto,
      taxasProduto,
      atual: calcularIndicadoresPreco(precoVendaAtualCalc),
      analisado: calcularIndicadoresPreco(precoAnalisado),
      precoSugerido: precoSugerido > 0 ? calcularIndicadoresPreco(precoSugerido) : null,
    };
  }, [
    produtoSelecionado,
    custoProducaoBase,
    custoMaoDeObra,
    custoEmbalagem,
    custoTotalProduto,
    custoBasePrecificacao,
    precoSimulado,
    precoSugerido,
    taxasProduto,
    custoFixoPorUnidade,
    rendimentoComercialProduto,
    calcularIndicadoresPreco,
  ]);

  const precoMinimoSeguro = useMemo(() => {
    if (custoBasePrecificacao <= 0) return 0;
    return calcularPrecoComLucro(0);
  }, [custoBasePrecificacao, calcularPrecoComLucro]);

  const precoVendaAtual = Number(produtoSelecionado?.preco_venda ?? 0);
  const precoEmAnalise = precoSimulado > 0 ? precoSimulado : precoVendaAtual;
  const analisandoPrecoInformado =
    precoSimulado > 0 && (precoVendaAtual === 0 || precoSimulado !== precoVendaAtual);

  useEffect(() => {
    if (!produtoSelecionado || !editorAberto || isPreparo) return;
    if (precificacaoCanalAberta) return;
    if (personalizacaoInicializadaRef.current === produtoSelecionado.id) return;

    const precoAtual = Number(produtoSelecionado.preco_venda);
    if (precoSugerido <= 0 && precoAtual <= 0) {
      personalizacaoInicializadaRef.current = produtoSelecionado.id;
      setPersonalizacaoAberta(false);
      return;
    }
    if (precoSugerido <= 0) return;

    personalizacaoInicializadaRef.current = produtoSelecionado.id;
    setPersonalizacaoAberta(produtoUtilizaPrecoPersonalizado(precoAtual, precoSugerido));
  }, [produtoSelecionado, editorAberto, isPreparo, precoSugerido, precificacaoCanalAberta]);

  const diagnosticoPreco = useMemo(() => {
    if (!produtoSelecionado || isPreparo || !calculos) return null;

    if (precoEmAnalise <= 0) {
      return {
        semantico: 'neutral' as const,
        titulo: undefined,
        texto: 'Informe um preço praticado para visualizar automaticamente lucro e margem.',
        destaque: false,
      };
    }

    const indicadores = calculos.analisado;
    const custoTotal = calculos.custoBasePrecificacao;
    const prejuizo = Math.abs(indicadores.lucroLiquido);

    if (indicadores.lucroLiquido < 0) {
      const base = analisandoPrecoInformado
        ? `O preço praticado informado de ${formatarMoeda(precoEmAnalise)} ainda não cobre o custo total de ${formatarMoeda(custoTotal)}.`
        : `O preço praticado de ${formatarMoeda(precoEmAnalise)} ainda não cobre o custo total de ${formatarMoeda(custoTotal)}.`;

      return {
        semantico: 'critical' as const,
        titulo: 'Atenção ao preço',
        texto: `${base} Nesse valor, o prejuízo seria de ${formatarMoeda(prejuizo)} por unidade. Vale revisar o valor ou os custos do produto.`,
        destaque: true,
      };
    }

    if (!incluirCustoFixo) {
      return {
        semantico: 'attention' as const,
        titulo: 'Custos fixos não incluídos',
        texto: `O preço praticado de ${formatarMoeda(precoEmAnalise)} cobre os custos diretos, mas este cálculo ainda não considera a parcela dos custos fixos do negócio.`,
        destaque: false,
      };
    }

    if (indicadores.margemLiquida < MARGEM_SAUDAVEL) {
      return {
        semantico: 'attention' as const,
        titulo: 'Margem apertada',
        texto: `O preço praticado de ${formatarMoeda(precoEmAnalise)} cobre os custos, mas a margem está abaixo do ideal. Considere ajustar o valor ou revisar os custos do produto.`,
        destaque: false,
      };
    }

    return {
      semantico: 'positive' as const,
      titulo: 'Excelente!',
      texto: 'O preço praticado cobre todos os custos cadastrados e gera uma margem saudável.',
      destaque: true,
    };
  }, [
    produtoSelecionado,
    isPreparo,
    calculos,
    precoEmAnalise,
    analisandoPrecoInformado,
    incluirCustoFixo,
  ]);

  const insightPreparo = useMemo(() => {
    if (!produtoSelecionado || !isPreparo || custoTotalProduto <= 0) return null;
    return `Este insumo custa ${formatarMoeda(custoTotalProduto)} para produzir e pode ser usado em outras fichas técnicas.`;
  }, [produtoSelecionado, isPreparo, custoTotalProduto]);

  const semanticoLucro = (lucro: number, margem: number): keyof typeof badgeSemantico => {
    if (lucro < 0) return 'critical';
    if (margem < MARGEM_SAUDAVEL) return 'attention';
    return 'positive';
  };

  const produtoEmRevisaoImpacto = useMemo(() => {
    if (!produtoSelecionado) return false;
    if (revisaoImpactoEventoId) return true;
    return alertaImpacto?.produtoIdsPendentes.includes(produtoSelecionado.id) ?? false;
  }, [produtoSelecionado, revisaoImpactoEventoId, alertaImpacto]);

  const resumoImpactoFinanceiro = useMemo(() => {
    if (!calculos?.precoSugerido || isPreparo) return null;

    if (precoVendaAtual > 0 && calculos.atual.lucroLiquido < 0) {
      return {
        semantico: 'critical' as const,
        texto: `Seu preço praticado gera prejuízo de ${formatarMoeda(Math.abs(calculos.atual.lucroLiquido))} por unidade.`,
      };
    }

    if (
      produtoEmRevisaoImpacto &&
      precoVendaAtual > 0 &&
      calculos.atual.margemLiquida < calculos.precoSugerido.margemLiquida
    ) {
      return {
        semantico: 'attention' as const,
        texto: 'Sua margem caiu após a atualização dos custos.',
      };
    }

    return null;
  }, [calculos, isPreparo, precoVendaAtual, produtoEmRevisaoImpacto]);

  const semTempoProducao = !isRevenda && !isPreparo && produtoSelecionado && tempoProducaoMin <= 0;
  const semFichaTecnica = produtoSelecionado && !isRevenda && !fichaTecnica;

  const salvarPrecoProduto = useCallback(
    async (preco: number) => {
      if (!produtoSelecionado || preco <= 0 || isPreparo) return;

      const item = produtoSelecionado as ProdutoListItem;
      setSalvandoPreco(true);
      try {
        await updateProduct(
          item.id,
          atualizarPayloadApiFromForm(
            {
              nome: item.nome,
              tipo: item.tipo,
              preco_venda: preco,
              custo_compra: item.custo_compra,
              rendimento: item.rendimento,
              unidade_rendimento: item.unidade_rendimento,
              tempo_producao: item.tempo_producao,
              categoria: item.categoria,
              incluir_custo_fixo: incluirCustoFixo,
            },
            { version: item.version, ativo: item.ativo ?? true, incluir_custo_fixo: incluirCustoFixo },
          ),
        );
        if (tenantId) {
          await queryClient.invalidateQueries({ queryKey: productsApiQueryKey(tenantId) });
          await queryClient.invalidateQueries({
            queryKey: produtoPrecosCanalPorProdutoQueryKey(tenantId, item.id),
          });
          if (revisaoImpactoEventoId) {
            concluirRevisaoProdutoImpacto(
              item.id,
              'Preço atualizado com sucesso.',
            );
          } else {
            marcarProdutoImpactoRevisado(tenantId, item.id);
            setImpactoVersao((v) => v + 1);
            dispararFlashProduto(item.id);
            toast.success('✓ Preço salvo com sucesso.', { duration: 4000 });
            fecharEditor();
          }
        } else {
          dispararFlashProduto(item.id);
          toast.success('✓ Preço salvo com sucesso.', { duration: 4000 });
          fecharEditor();
        }
      } catch {
        toast.error('Não foi possível salvar o preço. Tente novamente.');
      } finally {
        setSalvandoPreco(false);
      }
    },
    [produtoSelecionado, isPreparo, tenantId, queryClient, fecharEditor, dispararFlashProduto, revisaoImpactoEventoId, concluirRevisaoProdutoImpacto, incluirCustoFixo],
  );

  const handleManterPrecoAtualImpacto = useCallback(() => {
    if (!produtoSelecionado || !revisaoImpactoEventoId) return;
    concluirRevisaoProdutoImpacto(produtoSelecionado.id, 'Produto revisado com sucesso.');
  }, [produtoSelecionado, revisaoImpactoEventoId, concluirRevisaoProdutoImpacto]);

  const handleUsarPrecoSugerido = async () => {
    if (precoSugerido <= 0) return;
    await salvarPrecoProduto(precoSugerido);
  };

  const handleSalvarPrecoInformado = async () => {
    if (precoSimulado <= 0) return;
    await salvarPrecoProduto(precoSimulado);
  };

  const isLoading = loadingCatalog;

  if (isLoading) {
    return <PageLoadingSkeleton variant="blocks" className={classesRaizPrecificacao} />;
  }

  if (produtos.length === 0) {
    return (
      <div className={classesRaizPrecificacao}>
        <PageHeader titulo="Precificação" />
        <EmptyState
          icon={Package}
          titulo="Nenhum produto cadastrado"
          descricao="Cadastre produtos para começar a precificar."
          acao={{
            label: 'Ir para Produtos',
            onClick: () => navigate('/produtos'),
          }}
        />
      </div>
    );
  }

  return (
    <div className={`${classesRaizPrecificacao} pb-8`}>
      <PageHeader
        titulo="Precificação"
        descricao="Escolha um produto para consultar, revisar ou definir seu preço de venda."
      />

      {impactoConcluidoVisivel && (
        <ImpactoConcluidoCard ingrediente={ingredienteImpactoRef.current} />
      )}

      {alertaImpacto && !impactoConcluidoVisivel && (
        <CentralImpactoCard
          impacto={alertaImpacto}
          recolhido={impactoCardRecolhido}
          revisaoIniciada={impactoRevisaoIniciada}
          onRecolhidoChange={setImpactoCardRecolhido}
          onRevisar={handleRevisarImpacto}
          onVerDetalhes={() => setModalImpactoAberto(true)}
        />
      )}

      <div ref={assistenteRef} className="scroll-mt-6 space-y-2">
        <AssistenteInteligente
          resumo={assistente.resumo}
          onAcao={handleAcaoAssistente}
          mensagemContexto={mensagemContextoAssistente}
          pendenciaDestacada={pendenciaDestacadaAssistente}
          className={guiaDashboardPrejuizo.destacar ? guiaDashboardPrejuizo.classeDestaque : undefined}
        />
        <PopoverOrientacaoGuia
          aberto={guiaDashboardPrejuizo.popoverAberto}
          onFechar={() => guiaDashboardPrejuizo.setPopoverAberto(false)}
          mensagem={
            guiaDashboardPrejuizo.contexto?.mensagemOrientacao ??
            'Existem produtos sendo vendidos com prejuízo. Utilize o Assistente Inteligente para localizar rapidamente esses produtos e revisar seus preços.'
          }
        />
      </div>

      <ModalDetalhesImpacto
        aberto={modalImpactoAberto}
        onAbertoChange={setModalImpactoAberto}
        detalhes={alertaImpacto?.detalhesModal ?? null}
      />

      <div ref={maoObraRef} className="scroll-mt-6">
      <SecaoMaoDeObra
        aberta={maoObraAberta}
        onAbertaChange={setMaoObraAberta}
        configurada={maoObraConfigurada}
        totalParticipantes={totalParticipantes}
        totalEquipe={totalEquipe}
        horasMensais={horasMensais}
        custoMinutoCalc={custoMinutoCalc}
        custoHoraCalc={custoHoraCalc}
        participantes={participantes}
        diasInput={diasInput}
        horasInput={horasInput}
        rotuloTempoPreparo={rotuloTempoPreparo}
        isRevendaSelecionado={isRevenda}
        onAtualizarParticipante={maoDeObra.atualizarParticipante}
        onAdicionarParticipante={maoDeObra.adicionarParticipante}
        onRemoverParticipante={maoDeObra.removerParticipante}
        onDiasChange={maoDeObra.atualizarDias}
        onHorasChange={maoDeObra.atualizarHoras}
      />
      </div>

      <ProgressoPortfolioPrecificacao progresso={progressoPortfolio} />

      <div ref={listaProdutosRef} className="scroll-mt-6">
        <ExecucaoPrecificacao
          secaoListaRef={secaoListaRef}
          busca={busca}
          onBuscaChange={setBusca}
          resumo={resumoPrecificacao}
          produtos={produtosFiltrados}
          totalProdutosListaBase={produtosPainel.length}
          onLimparBusca={() => {
            setBusca('');
            setNavegacaoLista(null);
          }}
          navegacaoLista={navegacaoLista}
          produtosFlashSucesso={produtosFlashSucesso}
          produtosDestaqueSaindo={produtosDestaqueSaindo}
          saudePorProduto={saudePorProduto}
          produtoSelecionadoId={editorAberto ? produtoSelecionadoId : ''}
          onSelecionarProduto={selecionarProduto}
          onCriarFicha={abrirFichaNoProduto}
          onAbrirPrecosCanal={abrirPrecosCanal}
          canaisConfiguradosPorProduto={canaisConfiguradosPorProduto}
          todosSemFicha={todosVendidosSemFicha}
          onIrProdutos={() => navigate('/produtos')}
          onIrFichas={resolverPrimeiraFichaPendente}
          navegacaoAssistente={navegacaoAssistente}
        />
      </div>

      <EditorFichaTecnicaDialog
        open={fichaDialogAberto}
        onOpenChange={setFichaDialogAberto}
        produtoId={fichaDialogProdutoId}
        onSalvo={handleFichaSalva}
      />

      <EditorPrecificacaoShell
        modo="dialog"
        aberto={editorAberto}
        onAbertoChange={(aberto) => { if (!aberto) fecharEditor(); }}
        titulo={produtoSelecionado ? formatarNomeExibicao(produtoSelecionado.nome) : ''}
        descricao={produtoSelecionado ? getProdutoContexto(produtoSelecionado) : ''}
      >
        {produtoSelecionado && (
          <>
          {semFichaTecnica && (
            <FeedbackPrecificacao
              semantico="critical"
              titulo="Ficha técnica pendente"
              texto="Este produto ainda não possui ficha técnica. Cadastre a ficha para que o CustoCerto consiga calcular o custo com mais precisão."
              destaque
            />
          )}
          {semTempoProducao && (
            <FeedbackPrecificacao
              semantico="attention"
              titulo="Tempo de produção ausente"
              texto="Informe o tempo de produção na ficha técnica para incluir a mão de obra no cálculo deste produto."
              destaque
            />
          )}

          {calculos && (
            <>
              {/* Composição do custo */}
              <Card>
                <CardContent className="py-3 px-4">
                  <Collapsible open={composicaoCustoAberta} onOpenChange={setComposicaoCustoAberta}>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                      <div className="space-y-0.5 min-w-0">
                        <p className="text-xs font-medium text-muted-foreground">Custo total de produção</p>
                        <p className="text-2xl font-bold tracking-tight">
                          {formatarMoeda(calculos.custoBasePrecificacao)}
                        </p>
                      </div>
                      <CollapsibleTrigger asChild>
                        <Button type="button" variant="outline" size="sm" className="w-full sm:w-auto h-8 shrink-0">
                          {composicaoCustoAberta ? '▲ Ocultar composição do custo' : '▼ Ver composição do custo'}
                        </Button>
                      </CollapsibleTrigger>
                    </div>
                    <CollapsibleContent className="pt-3 space-y-4">
                      <div className="space-y-1">
                        <p className="text-base font-semibold">Composição do custo</p>
                        <p className="text-sm text-muted-foreground">
                          Valores por unidade comercial
                          {calculos.rendimentoComercial > 1 && (
                            <> — receita dividida por {calculos.rendimentoComercial} unidades</>
                          )}
                          .
                        </p>
                      </div>

                      <div className="space-y-0 text-sm">
                        <LinhaComposicaoCusto
                          titulo={produtoSelecionado.tipo === 'revenda' ? 'Custo de compra' : 'Ingredientes'}
                          descricao={
                            produtoSelecionado.tipo === 'revenda'
                              ? 'Valor pago na compra para revenda.'
                              : 'Custo dos ingredientes utilizados.'
                          }
                          valor={formatarMoeda(calculos.custoProducaoBase)}
                        />
                        <LinhaComposicaoCusto
                          titulo="Embalagem"
                          descricao="Custo da embalagem utilizada."
                          valor={formatarMoeda(calculos.custoEmbalagem)}
                        />
                        {!isRevenda && (
                          <LinhaComposicaoCusto
                            titulo="Mão de obra"
                            descricao="Tempo de produção convertido em custo."
                            valor={formatarMoeda(calculos.custoMaoDeObra)}
                            extra={
                              tempoProducaoMin > 0 ? (
                                <span className="block text-xs text-muted-foreground font-normal">
                                  ({tempoProducaoMin} min)
                                </span>
                              ) : undefined
                            }
                          />
                        )}

                        <div className="rounded-lg border bg-muted/20 p-3 space-y-2">
                          <p className="text-xs text-muted-foreground leading-relaxed">
                            Os custos fixos (aluguel, energia, internet etc.) não pertencem a um produto
                            específico. Para incluí-los no cálculo, utilize a opção na área de preço
                            recomendado.
                          </p>
                          <LinhaComposicaoCusto
                            titulo="Parcela do custo fixo"
                            descricao="Parcela dos custos fixos distribuída entre todas as unidades vendidas."
                            valor={
                              incluirCustoFixo
                                ? formatarMoeda(calculos.custoFixoPorUnidade)
                                : '—'
                            }
                            infoAction={
                              <PopoverInfoParcelaCustoFixo
                                totalCustosFixos={totalCustosFixosEfetivoValor}
                                volumeMensal={volumeMensalEstimado}
                                custoFixoPorUnidade={calculos.custoFixoPorUnidade}
                              />
                            }
                          />
                          {!incluirCustoFixo && (
                            <p className="text-xs text-muted-foreground italic">
                              Custo fixo não incluído neste cálculo.
                            </p>
                          )}
                        </div>
                        <div className={`flex justify-between py-3 px-3 rounded-lg border mt-2 ${badgeSemantico.neutral}`}>
                          <span className="font-medium">Custo total de produção</span>
                          <span className="text-lg font-bold">{formatarMoeda(calculos.custoBasePrecificacao)}</span>
                        </div>
                      </div>

                      <InsightCustoFixoElevado
                        custoFixoPorUnidade={calculos.custoFixoPorUnidade}
                        custoTotalReferencia={calculos.custoTotalProduto}
                        incluirCustoFixo={incluirCustoFixo}
                      />
                    </CollapsibleContent>
                  </Collapsible>
                </CardContent>
              </Card>

              {insightPreparo && (
                <FeedbackPrecificacao semantico="neutral" texto={insightPreparo} />
              )}

              {!isPreparo && calculos.precoSugerido && (
                <Card className="border shadow-sm bg-card">
                  <CardHeader className="pb-2 pt-4 px-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1 min-w-0">
                        <CardTitle className="text-base flex items-center gap-2">
                          <Sparkles size={17} className="text-primary shrink-0" />
                          Preço recomendado pelo CustoCerto
                        </CardTitle>
                        <CardDescription className="text-xs leading-snug">
                          Considera os custos configurados e uma margem inicial como ponto de partida.
                        </CardDescription>
                      </div>
                      <Badge variant="outline" className={`${badgeSemantico[SAUDE_MARGEM_RECOMENDADA.semantico]} text-xs shrink-0`}>
                        {SAUDE_MARGEM_RECOMENDADA.label}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4 px-4 pb-4">
                    <div className="rounded-lg border bg-muted/25 p-4 space-y-3">
                      {precoVendaAtual > 0 ? (
                        <div>
                          <p className="text-xs font-medium text-muted-foreground">Preço praticado atualmente</p>
                          <p className="text-2xl font-bold tracking-tight tabular-nums">
                            {formatarMoeda(precoVendaAtual)}
                          </p>
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground">Preço praticado ainda não informado.</p>
                      )}

                      <div className="flex justify-center py-0.5" aria-hidden>
                        <ArrowDown size={18} className="text-muted-foreground" />
                      </div>

                      <div>
                        <p className="text-xs font-medium text-muted-foreground">Novo preço recomendado</p>
                        <p className="text-4xl font-bold tracking-tight tabular-nums text-primary">
                          {formatarMoeda(precoSugerido)}
                        </p>
                      </div>

                      {precoVendaAtual > 0 && Math.abs(precoSugerido - precoVendaAtual) >= 0.0001 && (
                        <div className="border-t pt-3">
                          <p className="text-xs font-medium text-muted-foreground">Diferença necessária</p>
                          <p
                            className={`text-lg font-semibold tabular-nums ${
                              precoSugerido > precoVendaAtual
                                ? 'text-attention-surface-foreground'
                                : 'text-positive-surface-foreground'
                            }`}
                          >
                            {precoSugerido > precoVendaAtual ? '+' : ''}
                            {formatarMoeda(precoSugerido - precoVendaAtual)}
                          </p>
                        </div>
                      )}
                    </div>

                    {resumoImpactoFinanceiro && (
                      <div
                        className={`flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm ${
                          resumoImpactoFinanceiro.semantico === 'critical'
                            ? badgeSemantico.critical
                            : badgeSemantico.attention
                        }`}
                      >
                        <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                        <p className="leading-snug">{resumoImpactoFinanceiro.texto}</p>
                      </div>
                    )}

                    <AvisoImportantePrecificacao compact>
                      <p>O preço recomendado é baseado nas informações cadastradas.</p>
                      <p>Quanto mais completos os custos, mais preciso será o cálculo.</p>
                    </AvisoImportantePrecificacao>

                    <div className="flex items-center gap-3 rounded-md border px-3 py-2">
                      <Switch
                        checked={incluirCustoFixo}
                        onCheckedChange={(marcado) => void handleIncluirCustoFixoChange(marcado)}
                        disabled={salvandoPreferenciaCustoFixo}
                      />
                      <Label
                        className="text-sm cursor-pointer font-medium"
                        onClick={() => {
                          if (!salvandoPreferenciaCustoFixo) {
                            void handleIncluirCustoFixoChange(!incluirCustoFixo);
                          }
                        }}
                      >
                        Incluir custos fixos no cálculo
                      </Label>
                    </div>

                    <ComoCustosFixosDistribuidosCollapsible
                      totalCustosFixos={totalCustosFixosEfetivoValor}
                      volumeMensal={volumeMensalEstimado}
                      custoFixoPorUnidade={calculos.custoFixoPorUnidade}
                    />

                    <p className="text-xs text-muted-foreground flex flex-wrap items-center gap-1.5">
                      <span>Referência inicial do CustoCerto:</span>
                      <span className="font-medium text-foreground">{formatarPorcentagem(MARGEM_RECOMENDADA_PADRAO)}</span>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button type="button" className="text-muted-foreground hover:text-foreground inline-flex">
                            <Info size={13} />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent className="max-w-xs text-xs">
                          Sugestão inicial — ajuste conforme mercado, concorrência e estratégia de vendas.
                        </TooltipContent>
                      </Tooltip>
                    </p>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                      <ItemBasePreco
                        incluido={calculos.custoProducaoBase > 0}
                        label={isRevenda ? 'Custo de compra' : 'Ingredientes'}
                      />
                      <ItemBasePreco
                        incluido={calculos.custoEmbalagem > 0}
                        label="Embalagem"
                      />
                      {!isRevenda && (
                        <ItemBasePreco
                          incluido={calculos.custoMaoDeObra > 0}
                          label="Mão de obra"
                        />
                      )}
                      <ItemBasePreco
                        incluido={incluirCustoFixo}
                        label="Custos fixos"
                        motivoNeutro={incluirCustoFixo ? 'não configurada' : 'não incluído'}
                      />
                    </div>

                    <Button
                      onClick={() => void handleUsarPrecoSugerido()}
                      disabled={salvandoPreco}
                      className="w-full sm:w-auto"
                    >
                      <Save size={16} className="mr-2" />
                      {salvandoPreco ? 'Salvando...' : 'Usar preço recomendado'}
                    </Button>
                  </CardContent>
                </Card>
              )}

              {!isPreparo && (
                <div className="space-y-2">
                  {calculos.precoSugerido && (
                    <p className="text-center text-sm text-muted-foreground">ou personalize</p>
                  )}

                  <Collapsible open={personalizacaoAberta} onOpenChange={setPersonalizacaoAberta}>
                    <CollapsibleTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full justify-between font-medium h-9"
                      >
                        <span>
                          {personalizacaoAberta
                            ? '▲ Personalizar seu preço de venda'
                            : '▼ Personalizar seu preço de venda'}
                        </span>
                      </Button>
                    </CollapsibleTrigger>
                    <CollapsibleContent className="pt-3">
                      <Card>
                        <CardHeader className="pb-1 pt-4 px-4">
                          <CardTitle className="text-base">Personalizar seu preço de venda</CardTitle>
                          <CardDescription className="text-xs">
                            Por quanto você deseja vender este produto?
                          </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3 px-4 pb-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <Label className="input-label">Preço de venda praticado</Label>
                        <InputMoeda
                          value={precoSimulado}
                          onChange={handlePrecoPersonalizadoChange}
                          className="bg-background"
                        />
                      </div>
                      <div>
                        <Label className="input-label">Margem desejada</Label>
                        <div className="relative">
                          <Input
                            type="number"
                            inputMode="decimal"
                            min={0}
                            max={99.9}
                            step={0.1}
                            value={margemDesejada > 0 || precoSimulado > 0 ? margemDesejada : ''}
                            onChange={(e) => {
                              const bruto = e.target.value;
                              if (bruto === '') {
                                handleMargemDesejadaChange(0);
                                return;
                              }
                              const valor = Number.parseFloat(bruto.replace(',', '.'));
                              if (!Number.isFinite(valor)) return;
                              handleMargemDesejadaChange(valor);
                            }}
                            className="bg-background pr-8"
                            aria-invalid={!margemLiquidaValida(margemDesejada) && margemDesejada !== 0}
                          />
                          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                            %
                          </span>
                        </div>
                        {!margemLiquidaValida(margemDesejada) && margemDesejada !== 0 && (
                          <p className="text-xs text-destructive mt-1">
                            Informe uma margem entre 0% e menos de 100%.
                          </p>
                        )}
                      </div>
                    </div>
                    {precoVendaAtual > 0 && precoSimulado !== precoVendaAtual && (
                      <p className="text-xs text-muted-foreground">
                        Preço praticado salvo: {formatarMoeda(precoVendaAtual)}
                      </p>
                    )}

                    {precoEmAnalise > 0 && (
                      <>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <CardConsultivo
                            titulo="Lucro por unidade"
                            valor={formatarMoeda(calculos.analisado.lucroLiquido)}
                            semantico={semanticoLucro(calculos.analisado.lucroLiquido, calculos.analisado.margemLiquida)}
                          />
                          <CardConsultivo
                            titulo="Margem"
                            valor={formatarPorcentagem(calculos.analisado.margemLiquida)}
                            sub="% sobre o preço"
                            semantico={semanticoLucro(calculos.analisado.lucroLiquido, calculos.analisado.margemLiquida)}
                            ajuda={AJUDA_MARGEM}
                          />
                          <CardConsultivo
                            titulo="Markup"
                            valor={formatarPorcentagem(calculos.analisado.markup)}
                            sub="% sobre o custo"
                            semantico="neutral"
                            ajuda={AJUDA_MARKUP}
                          />
                        </div>

                        {precoMinimoSeguro > 0 && (
                          <div className={`rounded-lg border p-3 ${badgeSemantico.neutral}`}>
                            <p className="text-xs text-muted-foreground">
                              {incluirCustoFixo
                                ? 'Preço mínimo considerando custos fixos'
                                : 'Preço mínimo para cobrir o custo de produção'}
                            </p>
                            <p className="text-xl font-bold mt-0.5">{formatarMoeda(precoMinimoSeguro)}</p>
                            {!incluirCustoFixo && (
                              <p className="text-xs text-muted-foreground mt-1">
                                Abaixo deste valor o produto passa a gerar prejuízo na produção.
                              </p>
                            )}
                          </div>
                        )}

                        {diagnosticoPreco && (
                          <FeedbackPrecificacao
                            semantico={diagnosticoPreco.semantico}
                            titulo={diagnosticoPreco.titulo}
                            texto={diagnosticoPreco.texto}
                            destaque={diagnosticoPreco.destaque}
                          />
                        )}

                        <div className="flex flex-col sm:flex-row flex-wrap gap-2">
                        <Button
                          type="button"
                          onClick={() => void handleSalvarPrecoInformado()}
                          disabled={salvandoPreco || precoSimulado <= 0}
                          className="w-full sm:w-auto"
                        >
                          <Save size={16} className="mr-2" />
                          {salvandoPreco ? 'Salvando...' : 'Usar preço personalizado'}
                        </Button>
                        {revisaoImpactoEventoId && (
                          <Button
                            type="button"
                            variant="outline"
                            onClick={handleManterPrecoAtualImpacto}
                            disabled={salvandoPreco}
                            className="w-full sm:w-auto"
                          >
                            Manter preço praticado
                          </Button>
                        )}
                        </div>
                      </>
                    )}
                        </CardContent>
                      </Card>
                    </CollapsibleContent>
                  </Collapsible>

                  <div
                    id={ID_SECAO_PRECIFICACAO_CANAL}
                    ref={secaoPrecificacaoCanalRef}
                    className="scroll-mt-4"
                  >
                    <SecaoPrecificacaoPorCanal
                      aberta={precificacaoCanalAberta}
                      onAbertaChange={setPrecificacaoCanalAberta}
                      produtoId={produtoSelecionado.id}
                      precoRecomendadoBase={precoSugerido > 0 ? precoSugerido : precoVendaAtual}
                      custoUnitario={custoBasePrecificacao}
                    />
                  </div>
                </div>
              )}

            </>
          )}
          </>
        )}
      </EditorPrecificacaoShell>
    </div>
  );
}
