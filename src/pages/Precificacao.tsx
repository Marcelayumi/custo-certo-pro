import { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { Calculator, AlertTriangle, Edit3, Info, Save, Users, Check, X, Sparkles, Settings2, ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react';
import { useProductCatalog } from '@/hooks/useProductCatalog';
import { loadProductTaxasSimuladas, mergeTaxasSimulacao, useProductTaxasCatalogo } from '@/hooks/useProductTaxas';
import { useCustosFixos } from '@/hooks/useCustos';
import { useConfiguracoesNegocio } from '@/hooks/useConfiguracoesNegocio';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { EmptyState } from '@/components/ui/EmptyState';
import { InputMoeda } from '@/components/ui/InputMoeda';
import { formatarMoeda, formatarNomeExibicao, formatarPorcentagem, gerarId, getTipoProdutoLabel } from '@/lib/formatters';
import { atualizarConfiguracaoNegocioSerializado } from '@/lib/custos/atualizarConfiguracaoNegocio';
import {
  loadParticipantesExtras,
  saveParticipantesExtras,
  totalEquipeProducao,
  type ParticipanteProducao,
} from '@/lib/precificacao/participantesProducao';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { PRECIFICACAO_PRODUTO_QUERY } from '@/lib/navigation/precificacao';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { atualizarPayloadApiFromForm, type ProdutoListItem } from '@/lib/api/productMappers';
import { updateProduct } from '@/services/api/productService';
import { productsApiQueryKey } from '@/lib/products/queryKeys';
import { useTenantId } from '@/lib/auth/tenantScope';
import {
  calcularCustosUnitariosComerciais,
  custoFixoRateadoPorUnidade,
  tempoProducaoMinutos,
  totalCustosFixosEfetivo,
} from '@/lib/precificacao/custoUnitarioComercial';
import {
  AjudaRateioCustosFixosCollapsible,
  FormulaCustoFixoPorUnidade,
  InsightCustoFixoElevado,
  LinhaComposicaoCusto,
  PopoverInfoParcelaCustoFixo,
} from '@/components/custos/CustoFixoRateioUx';
import type { TipoProduto } from '@/types';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

const badgeSemantico = {
  positive: 'bg-positive-surface text-positive-surface-foreground border-positive-surface-foreground/30',
  attention: 'bg-attention-surface text-attention-surface-foreground border-attention-surface-foreground/30',
  neutral: 'bg-neutral-surface text-neutral-surface-foreground border-neutral-surface-foreground/30',
  critical: 'bg-critical-surface text-critical-surface-foreground border-critical-surface-foreground/30',
} as const;

const MARGEM_SAUDAVEL = 10;
const MARGEM_RECOMENDADA_PADRAO = 40;

function getProdutoContexto(produto: ProdutoListItem): string {
  switch (produto.tipo) {
    case 'preparo':
      return 'Insumo Produzido • Utilizado em outras fichas';
    case 'revenda':
      return 'Revenda • Vendido por unidade';
    case 'receita':
      return `Produzido • Receita rende ${produto.rendimento || 1} unidades`;
    case 'unitario':
      return 'Produzido • Vendido por unidade';
    default:
      return getTipoProdutoLabel(produto.tipo);
  }
}

function getTipoBadgeCurto(tipo: TipoProduto): string {
  if (tipo === 'preparo') return 'Insumo';
  if (tipo === 'revenda') return 'Revenda';
  if (tipo === 'receita') return 'Receita';
  return 'Produzido';
}

function ItemBasePreco({ incluido, label }: { incluido: boolean; label: string }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs">
      {incluido ? (
        <Check size={12} className="text-positive-surface-foreground shrink-0" />
      ) : (
        <X size={12} className="text-muted-foreground shrink-0" />
      )}
      {label}
    </span>
  );
}

function CardConsultivo({
  titulo,
  valor,
  sub,
  semantico = 'neutral',
}: {
  titulo: string;
  valor: string;
  sub?: string;
  semantico?: keyof typeof badgeSemantico;
}) {
  return (
    <div className={`rounded-lg border p-4 ${badgeSemantico[semantico]}`}>
      <p className="text-xs text-muted-foreground">{titulo}</p>
      <p className="text-xl font-bold mt-1">{valor}</p>
      {sub && <p className="text-[11px] text-muted-foreground mt-1">{sub}</p>}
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

interface TaxaSimulada {
  nome: string;
  tipo: string;
  valorOriginal: number;
  valorSimulado: number;
}

export default function Precificacao() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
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
  const [simuladorAberto, setSimuladorAberto] = useState(false);
  const [estrategiaAberta, setEstrategiaAberta] = useState(false);
  
  const [produtoSelecionadoId, setProdutoSelecionadoId] = useState<string>('');
  const [precoSimulado, setPrecoSimulado] = useState<number>(0);
  const [lucroDesejadoReais, setLucroDesejadoReais] = useState<number>(0);
  const [lucroDesejadoPercent, setLucroDesejadoPercent] = useState<number>(0);
  const [taxasSimuladas, setTaxasSimuladas] = useState<TaxaSimulada[]>([]);
  const [editandoTaxas, setEditandoTaxas] = useState(false);
  const [incluirCustoFixo, setIncluirCustoFixo] = useState(false);
  const areaPrecificacaoRef = useRef<HTMLDivElement>(null);
  const produtoUrlAplicado = useRef<string | null>(null);
  const scrollPrecificacaoPendente = useRef(false);
  
  // Mão de obra — equipe de produção
  const [participantes, setParticipantes] = useState<ParticipanteProducao[]>([
    { id: 'principal', nome: '', valorMensal: 0 },
  ]);
  const [diasInput, setDiasInput] = useState<number>(22);
  const [horasInput, setHorasInput] = useState<number>(8);
  const participantesInicializado = useRef(false);
  const participantesEmEdicao = useRef(false);

  const custoFixoPorUnidade = useMemo(
    () => custoFixoRateadoPorUnidade(custosFixos, volumeMensalEstimado, trabalhaEmCasa),
    [custosFixos, volumeMensalEstimado, trabalhaEmCasa],
  );

  const totalCustosFixosEfetivoValor = useMemo(
    () => totalCustosFixosEfetivo(custosFixos, trabalhaEmCasa),
    [custosFixos, trabalhaEmCasa],
  );

  useEffect(() => {
    if (!isConfigLoaded || participantesEmEdicao.current) return;
    const extras = loadParticipantesExtras(negocioId);
    const extrasTotal = totalEquipeProducao(extras);
    setParticipantes([
      {
        id: 'principal',
        nome: '',
        valorMensal: Math.max(0, salarioProducao - extrasTotal),
      },
      ...extras,
    ]);
    setDiasInput(diasProducaoMes);
    setHorasInput(horasProducaoDia);
    participantesInicializado.current = true;
  }, [isConfigLoaded, negocioId, salarioProducao, diasProducaoMes, horasProducaoDia]);

  const totalEquipe = useMemo(() => totalEquipeProducao(participantes), [participantes]);
  const totalParticipantes = participantes.length;

  const horasMensaisCalc = diasInput * horasInput;
  const custoHoraCalc = horasMensaisCalc > 0 ? totalEquipe / horasMensaisCalc : 0;
  const custoMinutoCalc = custoHoraCalc / 60;

  const atualizarParticipante = useCallback(
    (id: string, patch: Partial<Pick<ParticipanteProducao, 'nome' | 'valorMensal'>>) => {
      participantesEmEdicao.current = true;
      setParticipantes((prev) =>
        prev.map((item) => (item.id === id ? { ...item, ...patch } : item)),
      );
    },
    [],
  );

  const adicionarParticipante = useCallback(() => {
    participantesEmEdicao.current = true;
    setParticipantes((prev) => [
      ...prev,
      { id: gerarId(), nome: '', valorMensal: 0 },
    ]);
  }, []);

  const removerParticipante = useCallback((id: string) => {
    participantesEmEdicao.current = true;
    setParticipantes((prev) => prev.filter((item) => item.id !== id));
  }, []);

  useEffect(() => {
    if (!participantesInicializado.current) return;

    const timer = window.setTimeout(() => {
      const extras = participantes.slice(1);
      saveParticipantesExtras(negocioId, extras);

      const totalPersistido = totalEquipeProducao(participantes);
      const diasPersistidos = diasInput;
      const horasPersistidas = horasInput;

      if (
        totalPersistido === salarioProducao &&
        diasPersistidos === diasProducaoMes &&
        horasPersistidas === horasProducaoDia
      ) {
        participantesEmEdicao.current = false;
        return;
      }

      if (!tenantId) return;

      void atualizarConfiguracaoNegocioSerializado(queryClient, tenantId, {
        salario_producao: totalPersistido,
        dias_producao_mes: diasPersistidos,
        horas_producao_dia: horasPersistidas,
      }).then(() => {
        participantesEmEdicao.current = false;
      });
    }, 800);

    return () => window.clearTimeout(timer);
  }, [
    participantes,
    totalEquipe,
    diasInput,
    horasInput,
    negocioId,
    tenantId,
    queryClient,
    salarioProducao,
    diasProducaoMes,
    horasProducaoDia,
  ]);

  const produtoSelecionado = useMemo(() => {
    return produtos.find(p => p.id === produtoSelecionadoId);
  }, [produtos, produtoSelecionadoId]);

  const produtosValidos = useMemo(() => {
    return produtos.filter(p => {
      if (p.tipo === 'revenda') return p.custo_compra && Number(p.custo_compra) > 0;
      return fichas.some(f => f.produto_id === p.id);
    });
  }, [produtos, fichas]);

  const produtosVendidos = useMemo(
    () => produtosValidos.filter((p) => p.tipo !== 'preparo'),
    [produtosValidos],
  );
  const insumosProduzidos = useMemo(
    () => produtosValidos.filter((p) => p.tipo === 'preparo'),
    [produtosValidos],
  );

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

  const handleProdutoChange = useCallback((id: string) => {
    setProdutoSelecionadoId(id);
    const produto = produtos.find((p) => p.id === id);

    if (produto) {
      setPrecoSimulado(Number(produto.preco_venda));
      setLucroDesejadoPercent(MARGEM_RECOMENDADA_PADRAO);
      setSimuladorAberto(false);
      setEstrategiaAberta(false);
      void aplicarTaxasAoProduto(id);
    }
  }, [produtos, taxasVendaApi]);

  useEffect(() => {
    const produtoId = searchParams.get(PRECIFICACAO_PRODUTO_QUERY);
    if (!produtoId || loadingCatalog) return;
    if (produtoUrlAplicado.current === produtoId) return;
    if (!produtos.some((produto) => produto.id === produtoId)) return;

    produtoUrlAplicado.current = produtoId;
    handleProdutoChange(produtoId);
    scrollPrecificacaoPendente.current = true;
  }, [loadingCatalog, searchParams, produtos, handleProdutoChange]);

  useEffect(() => {
    if (!scrollPrecificacaoPendente.current || !produtoSelecionadoId) return;
    scrollPrecificacaoPendente.current = false;
    const timer = window.setTimeout(() => {
      areaPrecificacaoRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 150);
    return () => window.clearTimeout(timer);
  }, [produtoSelecionadoId]);

  const atualizarTaxaSimulada = (nome: string, novoValor: number) => {
    setTaxasSimuladas(prev => prev.map(t => 
      t.nome === nome ? { ...t, valorSimulado: novoValor } : t
    ));
  };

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

  const handleLucroReaisChange = (valor: number) => {
    setLucroDesejadoReais(valor);
    if (valor <= 0) return;
    if (custoBasePrecificacao > 0) {
      const precoNecessario = calcularPrecoComLucro(valor);
      const margem = precoNecessario > 0 ? (valor / precoNecessario) * 100 : 0;
      setLucroDesejadoPercent(Math.round(margem * 10) / 10);
    }
  };

  const handleLucroPercentChange = (valor: number) => {
    setLucroDesejadoPercent(valor);
    const divisor = 1 - valor / 100 - taxasProduto.percentuais / 100;
    if (divisor > 0) {
      const precoEstimado = (custoBasePrecificacao + taxasProduto.fixos) / divisor;
      const lucroEmReais = precoEstimado * (valor / 100);
      setLucroDesejadoReais(Math.round(lucroEmReais * 100) / 100);
    }
  };

  useEffect(() => {
    handleLucroPercentChange(MARGEM_RECOMENDADA_PADRAO);
  }, [custoBasePrecificacao, taxasProduto.percentuais, taxasProduto.fixos]);

  const precoSugerido = useMemo(() => {
    if (lucroDesejadoReais > 0) return calcularPrecoComLucro(lucroDesejadoReais);
    const divisor = 1 - lucroDesejadoPercent / 100 - taxasProduto.percentuais / 100;
    if (lucroDesejadoPercent > 0 && divisor > 0) {
      return (custoBasePrecificacao + taxasProduto.fixos) / divisor;
    }
    if (custoBasePrecificacao > 0) {
      const divisorPadrao = 1 - MARGEM_RECOMENDADA_PADRAO / 100 - taxasProduto.percentuais / 100;
      if (divisorPadrao > 0) return (custoBasePrecificacao + taxasProduto.fixos) / divisorPadrao;
    }
    return calcularPrecoComLucro(lucroDesejadoReais);
  }, [
    lucroDesejadoReais,
    lucroDesejadoPercent,
    custoBasePrecificacao,
    taxasProduto.percentuais,
    taxasProduto.fixos,
    calcularPrecoComLucro,
  ]);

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

  const calculos = useMemo(() => {
    if (!produtoSelecionado || custoProducaoBase === 0) return null;

    const precoVendaAtual = Number(produtoSelecionado.preco_venda);
    const precoAnalisado = precoSimulado > 0 ? precoSimulado : precoSugerido;

    return {
      custoProducaoBase,
      custoMaoDeObra,
      custoEmbalagem,
      custoTotalProduto,
      custoBasePrecificacao,
      custoFixoPorUnidade,
      rendimentoComercial: rendimentoComercialProduto,
      taxasProduto,
      atual: calcularIndicadoresPreco(precoVendaAtual),
      analisado: calcularIndicadoresPreco(precoAnalisado > 0 ? precoAnalisado : precoSimulado),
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

  const insightConsultivo = useMemo(() => {
    if (!produtoSelecionado) return null;
    if (isPreparo && custoTotalProduto > 0) {
      return `Este insumo custa ${formatarMoeda(custoTotalProduto)} para produzir e pode ser usado em outras fichas técnicas.`;
    }
    if (!fichaTecnica && !isRevenda) {
      return 'Este produto ainda não possui ficha técnica. Cadastre a ficha para calcular o preço corretamente.';
    }
    if (!calculos) return null;

    const referencia = simuladorAberto && precoSimulado > 0 ? calculos.analisado : calculos.atual;
    const margem = referencia.margemLiquida;
    const lucro = referencia.lucroLiquido;

    const mensagens: string[] = [];
    if (!incluirCustoFixo && !isPreparo) {
      mensagens.push('O preço foi calculado sem considerar custos fixos.');
    }
    if (lucro < 0) {
      mensagens.push('O preço atual não cobre os custos de produção.');
    } else if (margem < MARGEM_SAUDAVEL) {
      mensagens.push('A margem está abaixo da média. Revise o preço ou reduza custos.');
    } else if (!isPreparo) {
      mensagens.push('Este produto cobre todos os custos e possui uma margem saudável.');
    }

    return mensagens.length > 0 ? mensagens.join(' ') : null;
  }, [
    produtoSelecionado,
    isPreparo,
    custoTotalProduto,
    fichaTecnica,
    isRevenda,
    calculos,
    incluirCustoFixo,
    simuladorAberto,
    precoSimulado,
  ]);

  const semanticoInsight: keyof typeof badgeSemantico = useMemo(() => {
    if (!produtoSelecionado) return 'neutral';
    if ((!fichaTecnica && !isRevenda)) return 'critical';
    if (!calculos) return 'neutral';

    const referencia = simuladorAberto && precoSimulado > 0 ? calculos.analisado : calculos.atual;
    if (referencia.lucroLiquido < 0) return 'critical';
    if (!incluirCustoFixo && !isPreparo) return 'attention';
    if (referencia.margemLiquida < MARGEM_SAUDAVEL) return 'attention';
    if (isPreparo) return 'neutral';
    return 'positive';
  }, [produtoSelecionado, fichaTecnica, isRevenda, calculos, isPreparo, incluirCustoFixo, simuladorAberto, precoSimulado]);

  const semanticoLucro = (lucro: number, margem: number): keyof typeof badgeSemantico => {
    if (lucro < 0) return 'critical';
    if (margem < MARGEM_SAUDAVEL) return 'attention';
    return 'positive';
  };

  const precoVendaAtual = Number(produtoSelecionado?.preco_venda ?? 0);
  const semPrecoVenda = !isPreparo && produtoSelecionado && precoVendaAtual === 0;
  const semTempoProducao = !isRevenda && !isPreparo && produtoSelecionado && tempoProducaoMin <= 0;
  const semFichaTecnica = produtoSelecionado && !isRevenda && !fichaTecnica;
  const estrategiaPersonalizada = lucroDesejadoPercent !== MARGEM_RECOMENDADA_PADRAO;
  const saudeMargemRecomendada = getSaudeMargem(lucroDesejadoPercent);

  const recomendacaoAutomatica = useMemo(() => {
    if (!calculos?.precoSugerido || isPreparo) return null;
    if (lucroDesejadoPercent < 25) {
      return {
        semantico: 'critical' as const,
        texto: 'A margem escolhida pode deixar o produto vulnerável a aumentos de custos.',
      };
    }
    if (estrategiaPersonalizada) {
      return {
        semantico: 'attention' as const,
        texto: 'Você está utilizando uma margem personalizada.',
        complemento:
          'A recomendação do CustoCerto serve como ponto de partida, mas você pode ajustar a margem conforme sua estratégia de vendas.',
      };
    }
    return {
      semantico: 'positive' as const,
      texto: `Recomendamos iniciar as vendas por ${formatarMoeda(precoSugerido)}. Esse preço cobre todos os custos e gera uma margem saudável.`,
    };
  }, [calculos?.precoSugerido, estrategiaPersonalizada, isPreparo, lucroDesejadoPercent, precoSugerido]);

  const handleUsarPrecoSugerido = async () => {
    if (!produtoSelecionado || precoSugerido <= 0 || isPreparo) return;
    const item = produtoSelecionado as ProdutoListItem;
    setSalvandoPreco(true);
    try {
      await updateProduct(
        item.id,
        atualizarPayloadApiFromForm(
          {
            nome: item.nome,
            tipo: item.tipo,
            preco_venda: precoSugerido,
            custo_compra: item.custo_compra,
            rendimento: item.rendimento,
            unidade_rendimento: item.unidade_rendimento,
            tempo_producao: item.tempo_producao,
            categoria: item.categoria,
          },
          { version: item.version, ativo: item.ativo ?? true },
        ),
      );
      if (tenantId) {
        await queryClient.invalidateQueries({ queryKey: productsApiQueryKey(tenantId) });
      }
      setPrecoSimulado(precoSugerido);
      setModoPrecificacao('preco');
      toast.success('Preço de venda atualizado com sucesso.');
    } catch {
      toast.error('Não foi possível atualizar o preço. Tente novamente.');
    } finally {
      setSalvandoPreco(false);
    }
  };

  const isLoading = loadingCatalog;

  if (isLoading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (produtosValidos.length === 0) {
    return (
      <div className="space-y-6 animate-fade-in">
        <h1 className="page-header">Precificar Produto</h1>
        <EmptyState
          icon={Calculator}
          titulo="Nenhum produto para precificar"
          descricao="Para calcular a precificação, cadastre a ficha técnica dos seus produtos ou o custo de compra para produtos de revenda."
          acao={{
            label: 'Criar Ficha Técnica',
            onClick: () => navigate('/fichas-tecnicas'),
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in pb-8">
      <div>
        <h1 className="page-header mb-1">Precificar Produto</h1>
        <p className="text-sm text-muted-foreground">
          Quanto devo cobrar para vender com lucro?
        </p>
      </div>

      {/* 1. Seleção do produto */}
      <Card>
        <CardContent className="pt-6 space-y-3">
          <div>
            <Label className="input-label">O que deseja precificar?</Label>
            <Select value={produtoSelecionadoId} onValueChange={handleProdutoChange}>
              <SelectTrigger className="bg-background">
                <SelectValue placeholder="Escolha um produto ou insumo" />
              </SelectTrigger>
              <SelectContent className="bg-popover border shadow-lg">
                {produtosVendidos.length > 0 && (
                  <SelectGroup>
                    <SelectLabel>Produtos vendidos</SelectLabel>
                    {produtosVendidos.map((produto) => (
                      <SelectItem key={produto.id} value={produto.id}>
                        <div className="flex flex-col gap-0.5">
                          <div className="flex items-center gap-2">
                            <span>{formatarNomeExibicao(produto.nome)}</span>
                            <Badge variant="outline" className="text-xs">
                              {getTipoBadgeCurto(produto.tipo)}
                            </Badge>
                          </div>
                          <span className="text-[11px] text-muted-foreground">{getProdutoContexto(produto)}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectGroup>
                )}
                {insumosProduzidos.length > 0 && (
                  <SelectGroup>
                    <SelectLabel>Insumos produzidos</SelectLabel>
                    {insumosProduzidos.map((produto) => (
                      <SelectItem key={produto.id} value={produto.id}>
                        <div className="flex flex-col gap-0.5">
                          <div className="flex items-center gap-2">
                            <span>{formatarNomeExibicao(produto.nome)}</span>
                            <Badge variant="outline" className="text-xs">Insumo</Badge>
                          </div>
                          <span className="text-[11px] text-muted-foreground">{getProdutoContexto(produto)}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectGroup>
                )}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground mt-2">
              Produtos vendidos geram sugestão de preço. Insumos produzidos mostram o custo para uso em outras fichas.
            </p>
          </div>
        </CardContent>
      </Card>

      {produtoSelecionado && (
        <div ref={areaPrecificacaoRef} className="scroll-mt-6 space-y-6">
          {/* Identificação do produto */}
          <Card className={`border ${badgeSemantico.neutral}`}>
            <CardContent className="pt-4 pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-semibold text-base">{formatarNomeExibicao(produtoSelecionado.nome)}</p>
                <Badge variant="outline" className={`text-xs ${badgeSemantico.neutral}`}>
                  {getTipoBadgeCurto(produtoSelecionado.tipo)}
                </Badge>
                <span className="text-sm text-muted-foreground">{getProdutoContexto(produtoSelecionado)}</span>
              </div>
            </CardContent>
          </Card>

          {/* Avisos orientativos */}
          {semFichaTecnica && (
            <Alert className={`${badgeSemantico.critical} border`}>
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription className="text-sm">
                Este produto ainda não possui ficha técnica. Cadastre a ficha para calcular o preço corretamente.
              </AlertDescription>
            </Alert>
          )}
          {semPrecoVenda && (
            <Alert className={`${badgeSemantico.attention} border`}>
              <Info className="h-4 w-4" />
              <AlertDescription className="text-sm">
                Informe o preço de venda para calcular lucro e margem.
              </AlertDescription>
            </Alert>
          )}
          {semTempoProducao && (
            <Alert className={`${badgeSemantico.attention} border`}>
              <Info className="h-4 w-4" />
              <AlertDescription className="text-sm">
                ATENÇÃO: Informe o tempo de produção na ficha técnica para calcular a mão de obra.
              </AlertDescription>
            </Alert>
          )}

          {calculos && (
            <>
              {/* Composição do custo */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">Composição do custo</CardTitle>
                  <CardDescription>
                    Valores por unidade comercial
                    {calculos.rendimentoComercial > 1 && (
                      <> — receita dividida por {calculos.rendimentoComercial} unidades</>
                    )}
                    .
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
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
                      <p className="text-xs text-muted-foreground italic py-1">Custo fixo não incluído</p>
                    )}
                    <div className={`flex justify-between py-3 px-3 rounded-lg border mt-2 ${badgeSemantico.neutral}`}>
                      <span className="font-medium">Custo total de produção</span>
                      <span className="text-lg font-bold">{formatarMoeda(calculos.custoBasePrecificacao)}</span>
                    </div>
                  </div>

                  {incluirCustoFixo && (
                    <FormulaCustoFixoPorUnidade
                      totalCustosFixos={totalCustosFixosEfetivoValor}
                      volumeMensal={volumeMensalEstimado}
                      custoFixoPorUnidade={calculos.custoFixoPorUnidade}
                    />
                  )}

                  <AjudaRateioCustosFixosCollapsible />

                  <InsightCustoFixoElevado
                    custoFixoPorUnidade={calculos.custoFixoPorUnidade}
                    custoTotalReferencia={calculos.custoTotalProduto}
                    incluirCustoFixo={incluirCustoFixo}
                  />

                  <div className="flex items-center gap-3 pt-1">
                    <Switch checked={incluirCustoFixo} onCheckedChange={setIncluirCustoFixo} />
                    <Label
                      className="text-sm cursor-pointer"
                      onClick={() => setIncluirCustoFixo(!incluirCustoFixo)}
                    >
                      Incluir parcela do custo fixo no cálculo
                    </Label>
                  </div>
                </CardContent>
              </Card>

              {/* Insights */}
              {insightConsultivo && (
                <Alert className={`${badgeSemantico[semanticoInsight]} border`}>
                  <Info className="h-4 w-4" />
                  <AlertDescription className="text-sm">{insightConsultivo}</AlertDescription>
                </Alert>
              )}

              {!isPreparo && calculos.precoSugerido && (
                <Card className={`border ${badgeSemantico.attention}`}>
                  <CardHeader className="pb-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-2">
                        <CardTitle className="text-base flex items-center gap-2">
                          <Sparkles size={18} />
                          Preço recomendado pelo CustoCerto
                        </CardTitle>
                        <CardDescription>
                          Este valor considera todos os custos do produto e usa uma recomendação inicial para apoiar sua decisão.
                        </CardDescription>
                      </div>
                      <Badge variant="outline" className={`${badgeSemantico[saudeMargemRecomendada.semantico]} text-xs`}>
                        {saudeMargemRecomendada.label}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-5">
                    <div className="space-y-2">
                      <p className="text-xs text-muted-foreground">Preço recomendado</p>
                      <p className="text-4xl font-bold">{formatarMoeda(precoSugerido)}</p>
                      <p className="text-sm text-muted-foreground">
                        Como ponto de partida, o CustoCerto sugere este valor para ajudar na sua tomada de decisão.
                      </p>
                    </div>

                    <div className="rounded-lg border bg-background/70 p-4 space-y-2">
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="text-muted-foreground">Nossa recomendação</span>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <button type="button" className="text-muted-foreground hover:text-foreground">
                              <Info size={14} />
                            </button>
                          </TooltipTrigger>
                          <TooltipContent className="max-w-xs">
                            A margem recomendada representa uma referencia inicial baseada em uma faixa considerada saudavel para pequenos negocios.
                            {' '}Voce pode aumenta-la ou reduzi-la conforme seu mercado, concorrencia e estrategia de vendas.
                          </TooltipContent>
                        </Tooltip>
                      </div>
                      <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
                        <span className="text-3xl font-bold">{formatarPorcentagem(lucroDesejadoPercent)}</span>
                        <span className="text-sm text-muted-foreground">Faixa saudável: 35% a 45%</span>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Essa e uma referencia inicial. Voce pode aumentar ou reduzir essa margem conforme seu mercado, concorrencia e estrategia de vendas.
                      </p>
                    </div>

                    <div className="space-y-1">
                      <p className="text-xs font-medium text-muted-foreground">Baseado em:</p>
                      <div className="flex flex-wrap gap-x-4 gap-y-1">
                        <ItemBasePreco incluido label={isRevenda ? 'Custo de compra' : 'Ingredientes'} />
                        <ItemBasePreco incluido={calculos.custoEmbalagem > 0} label="Embalagem" />
                        <ItemBasePreco incluido={calculos.custoMaoDeObra > 0} label="Mão de obra" />
                        <ItemBasePreco incluido={incluirCustoFixo} label="Custos fixos" />
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-3">
                      <Button
                        onClick={() => void handleUsarPrecoSugerido()}
                        disabled={salvandoPreco}
                        className="w-full sm:w-auto"
                      >
                        <Save size={16} className="mr-2" />
                        {salvandoPreco ? 'Salvando...' : 'Usar preço recomendado'}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full sm:w-auto"
                        onClick={() => setSimuladorAberto((prev) => !prev)}
                      >
                        Simular outro preço
                      </Button>
                    </div>

                    {recomendacaoAutomatica && (
                      <Alert className={`${badgeSemantico[recomendacaoAutomatica.semantico]} border`}>
                        <Info className="h-4 w-4" />
                        <AlertDescription className="text-sm">
                          <span>{recomendacaoAutomatica.texto}</span>
                          {'complemento' in recomendacaoAutomatica && recomendacaoAutomatica.complemento ? (
                            <span className="block mt-1">{recomendacaoAutomatica.complemento}</span>
                          ) : null}
                        </AlertDescription>
                      </Alert>
                    )}

                    <Collapsible open={estrategiaAberta} onOpenChange={setEstrategiaAberta}>
                      <CollapsibleTrigger asChild>
                        <button
                          type="button"
                          className="flex w-full items-center justify-between gap-3 rounded-lg border bg-background px-4 py-3 text-left transition-colors hover:bg-muted/40"
                        >
                          <div className="space-y-1">
                            <div className="inline-flex items-center gap-2 text-sm font-medium">
                              <Settings2 size={15} />
                              Personalizar estratégia de precificação
                            </div>
                            <p className="text-xs text-muted-foreground">
                              Altere a margem recomendada caso queira utilizar outra estratégia.
                            </p>
                          </div>
                          {estrategiaAberta ? (
                            <ChevronUp size={16} className="shrink-0 text-muted-foreground" />
                          ) : (
                            <ChevronDown size={16} className="shrink-0 text-muted-foreground" />
                          )}
                        </button>
                      </CollapsibleTrigger>
                      <CollapsibleContent className="pt-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <Label className="input-label">Lucro desejado por unidade</Label>
                            <InputMoeda value={lucroDesejadoReais} onChange={handleLucroReaisChange} className="bg-background" />
                          </div>
                          <div>
                            <Label className="input-label">Margem desejada</Label>
                            <div className="flex items-center gap-2">
                              <Input
                                type="number"
                                value={lucroDesejadoPercent}
                                onChange={(e) => handleLucroPercentChange(Number(e.target.value))}
                                className="bg-background"
                                step="0.5"
                                min="0"
                              />
                              <span className="text-muted-foreground">%</span>
                            </div>
                          </div>
                        </div>
                      </CollapsibleContent>
                    </Collapsible>
                  </CardContent>
                </Card>
              )}

              {!isPreparo && (
                <Collapsible open={simuladorAberto} onOpenChange={setSimuladorAberto}>
                  <Card>
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <CardTitle className="text-base">Definir / Simular preço de venda</CardTitle>
                          <CardDescription>
                            Informe um preço para descobrir automaticamente seu lucro e margem.
                          </CardDescription>
                        </div>
                        <CollapsibleTrigger asChild>
                          <Button type="button" variant="ghost" size="sm">
                            {simuladorAberto ? 'Recolher' : 'Expandir'}
                          </Button>
                        </CollapsibleTrigger>
                      </div>
                    </CardHeader>
                    <CollapsibleContent>
                      <CardContent className="space-y-4 pt-1">
                        <div>
                          <Label className="input-label">Preço de venda</Label>
                          <InputMoeda value={precoSimulado} onChange={setPrecoSimulado} className="bg-background" />
                          {precoVendaAtual > 0 && precoSimulado !== precoVendaAtual && (
                            <p className="text-xs text-muted-foreground mt-1">
                              Preço cadastrado: {formatarMoeda(precoVendaAtual)}
                            </p>
                          )}
                        </div>

                        {precoSimulado > 0 && (
                          <>
                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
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
                              />
                              <CardConsultivo
                                titulo="Markup"
                                valor={formatarPorcentagem(calculos.analisado.markup)}
                                sub="% sobre o custo"
                                semantico="neutral"
                              />
                              <CardConsultivo
                                titulo="Lucro sobre custo"
                                valor={formatarPorcentagem(calculos.analisado.percentualLucro)}
                                semantico="neutral"
                              />
                              <CardConsultivo
                                titulo="Retorno"
                                valor={formatarPorcentagem(calculos.analisado.retorno)}
                                sub="Sobre o investimento"
                                semantico="neutral"
                              />
                            </div>

                            {precoMinimoSeguro > 0 && (
                              <div className={`rounded-lg border p-4 ${badgeSemantico.neutral}`}>
                                <p className="text-xs text-muted-foreground">Preço mínimo sem prejuízo</p>
                                <p className="text-2xl font-bold mt-1">{formatarMoeda(precoMinimoSeguro)}</p>
                                <p className="text-xs text-muted-foreground mt-2">
                                  Abaixo deste valor o produto passa a gerar prejuízo.
                                </p>
                              </div>
                            )}
                          </>
                        )}
                      </CardContent>
                    </CollapsibleContent>
                  </Card>
                </Collapsible>
              )}

              {/* Taxas para simulação */}
              {taxasSimuladas.length > 0 && (
                <Collapsible open={editandoTaxas} onOpenChange={setEditandoTaxas}>
                  <Card>
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-base flex items-center gap-2">
                          <Edit3 size={18} />
                          Taxas de venda para simulação
                        </CardTitle>
                        <CollapsibleTrigger asChild>
                          <Button variant="ghost" size="sm">
                            {editandoTaxas ? 'Fechar' : 'Editar taxas'}
                          </Button>
                        </CollapsibleTrigger>
                      </div>
                      <CardDescription>
                        Taxas de cartão, iFood, etc. Usado apenas para simulação.
                      </CardDescription>
                    </CardHeader>
                    <CollapsibleContent>
                      <CardContent className="pt-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                          {taxasSimuladas.map((taxa) => (
                            <div key={taxa.nome} className="flex items-center gap-2 p-3 bg-muted/30 rounded-lg">
                              <div className="flex-1">
                                <p className="text-sm font-medium">{taxa.nome}</p>
                                <p className="text-xs text-muted-foreground">
                                  Original: {taxa.tipo === 'percentual' ? `${taxa.valorOriginal}%` : formatarMoeda(taxa.valorOriginal)}
                                </p>
                              </div>
                              <Input
                                type="number"
                                value={taxa.valorSimulado}
                                onChange={(e) => atualizarTaxaSimulada(taxa.nome, Number(e.target.value))}
                                className="w-20 bg-background"
                                step="0.1"
                                min="0"
                              />
                              <span className="text-sm text-muted-foreground w-6">
                                {taxa.tipo === 'percentual' ? '%' : ''}
                              </span>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </CollapsibleContent>
                  </Card>
                </Collapsible>
              )}

              {(calculos.taxasProduto.percentuais > 0 || calculos.taxasProduto.fixos > 0) && (
                <div className={`rounded-lg border p-4 ${badgeSemantico.neutral}`}>
                  <div className="flex items-center gap-2 text-sm flex-wrap">
                    <span className="text-muted-foreground">Taxas aplicadas:</span>
                    {calculos.taxasProduto.percentuais > 0 && (
                      <Badge variant="outline">{calculos.taxasProduto.percentuais}%</Badge>
                    )}
                    {calculos.taxasProduto.fixos > 0 && (
                      <Badge variant="outline">{formatarMoeda(calculos.taxasProduto.fixos)} fixo</Badge>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* 5. Configuração de mão de obra — recolhível no final */}
      <Collapsible open={maoObraAberta} onOpenChange={setMaoObraAberta}>
        <Card>
          <CollapsibleTrigger asChild>
            <button type="button" className="w-full text-left">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Users size={18} className="text-muted-foreground" />
                    Configuração da mão de obra
                  </CardTitle>
                  <span className="text-xs text-muted-foreground shrink-0">
                    {maoObraAberta ? 'Recolher' : 'Expandir'}
                  </span>
                </div>
                {!maoObraAberta && (
                  <CardDescription>
                    Equipe de produção: {formatarMoeda(totalEquipe)}/mês · {formatarMoeda(custoMinutoCalc)} por minuto
                  </CardDescription>
                )}
              </CardHeader>
            </button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <CardContent className="space-y-4 pt-0">
              <div className={`rounded-lg border p-4 space-y-3 ${badgeSemantico.attention}`}>
                <p className="text-sm font-semibold">💡 Quem deve ser considerado aqui?</p>
                <p className="text-xs leading-relaxed">
                  Informe apenas as pessoas que participam diretamente da produção dos produtos.
                </p>
                <div className="text-xs space-y-2 leading-relaxed">
                  <p className="font-medium">Exemplos:</p>
                  <ul className="space-y-0.5">
                    <li>✔ confeiteira</li>
                    <li>✔ cozinheiro</li>
                    <li>✔ ajudante de produção</li>
                    <li>✔ proprietário, quando também produz</li>
                  </ul>
                  <p className="font-medium pt-1">Não inclua:</p>
                  <ul className="space-y-0.5">
                    <li>✖ atendimento</li>
                    <li>✖ caixa</li>
                    <li>✖ administrativo</li>
                    <li>✖ entregadores</li>
                  </ul>
                  <p className="pt-1">
                    Esses custos já devem ser informados na tela de Custos e são considerados automaticamente
                    através do rateio dos custos fixos.
                  </p>
                </div>
              </div>

              <p className="text-xs text-muted-foreground">
                Esses dados são utilizados para calcular o custo da mão de obra diretamente envolvida na fabricação dos produtos.
              </p>

              {isRevenda && produtoSelecionado && (
                <Alert className={`${badgeSemantico.neutral} border text-xs`}>
                  <Info className="h-4 w-4" />
                  <AlertDescription className="text-xs text-muted-foreground">
                    O produto selecionado é de revenda — mão de obra não entra no custo dele, mas vale para produtos produzidos.
                  </AlertDescription>
                </Alert>
              )}

              <div className={`rounded-lg border p-4 ${badgeSemantico.neutral}`}>
                <div className="flex items-center gap-1.5">
                  <p className="text-xs text-muted-foreground">Equipe de produção</p>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        className="text-muted-foreground hover:text-foreground"
                        aria-label="Orientação sobre equipe de produção"
                      >
                        <Info size={12} />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent className="max-w-xs text-xs leading-relaxed">
                      A mão de obra considera apenas quem participa da fabricação dos produtos.
                      <br />
                      <br />
                      Funcionários de atendimento, entrega e administração fazem parte dos custos fixos e não devem ser incluídos aqui.
                    </TooltipContent>
                  </Tooltip>
                </div>
                <p className="text-2xl font-bold mt-1">{formatarMoeda(totalEquipe)}</p>
                <p className="text-sm text-muted-foreground mt-1">
                  {totalParticipantes} {totalParticipantes === 1 ? 'participante' : 'participantes'}
                </p>
              </div>

              <div className="space-y-3">
                {participantes.map((participante, index) => (
                  <div key={participante.id} className="rounded-lg border p-4 space-y-3 bg-background">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm font-medium text-foreground">
                        {index === 0 ? 'Participante principal' : `Participante ${index + 1}`}
                      </p>
                      {index > 0 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-8 shrink-0 text-muted-foreground hover:text-destructive"
                          onClick={() => removerParticipante(participante.id)}
                        >
                          <Trash2 size={14} className="mr-1.5" />
                          Remover
                        </Button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <Label className="input-label">Nome (opcional)</Label>
                        <Input
                          value={participante.nome}
                          onChange={(e) =>
                            atualizarParticipante(participante.id, { nome: e.target.value })
                          }
                          placeholder="Ex.: João"
                          className="bg-background"
                        />
                      </div>
                      <div>
                        <Label className="input-label">Valor mensal</Label>
                        <InputMoeda
                          value={participante.valorMensal}
                          onChange={(valor) =>
                            atualizarParticipante(participante.id, { valorMensal: valor })
                          }
                          className="bg-background"
                          placeholder="Quanto recebe por mês"
                        />
                        <p className="text-xs text-muted-foreground mt-1">Quanto recebe por mês</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-muted-foreground"
                onClick={adicionarParticipante}
              >
                <Plus size={16} className="mr-2" />
                Adicionar participante da produção
              </Button>

              <p className="text-xs text-muted-foreground leading-relaxed rounded-lg border border-dashed p-3 bg-muted/30">
                <span className="font-medium text-foreground/80">E se o proprietário faz várias funções?</span>
                {' '}
                Considere apenas a parte do pró-labore correspondente ao tempo dedicado à produção.
                Caso ele trabalhe exclusivamente produzindo, informe o valor integral.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label className="input-label">Dias de produção por mês</Label>
                  <Input
                    type="number"
                    value={diasInput}
                    onChange={(e) => {
                      participantesEmEdicao.current = true;
                      setDiasInput(Number(e.target.value) || 0);
                    }}
                    className="bg-background"
                    min={1}
                    max={31}
                  />
                </div>
                <div>
                  <Label className="input-label">Horas de produção por dia</Label>
                  <Input
                    type="number"
                    value={horasInput}
                    onChange={(e) => {
                      participantesEmEdicao.current = true;
                      setHorasInput(Number(e.target.value) || 0);
                    }}
                    className="bg-background"
                    min={1}
                    max={24}
                    step="0.5"
                  />
                </div>
              </div>

              {totalEquipe > 0 && (
                <div className="grid grid-cols-2 gap-4">
                  <div className={`p-3 rounded-lg border ${badgeSemantico.neutral}`}>
                    <p className="text-xs text-muted-foreground">Custo da hora de produção</p>
                    <p className="text-lg font-bold">{formatarMoeda(custoHoraCalc)}</p>
                  </div>
                  <div className={`p-3 rounded-lg border ${badgeSemantico.neutral}`}>
                    <p className="text-xs text-muted-foreground">Custo do minuto de produção</p>
                    <p className="text-lg font-bold">{formatarMoeda(custoMinutoCalc)}</p>
                  </div>
                </div>
              )}

              <Alert className={`${badgeSemantico.attention} border`}>
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription className="text-xs leading-relaxed">
                  A mesma pessoa não deve ser considerada simultaneamente como mão de obra da produção e como custo fixo administrativo.
                </AlertDescription>
              </Alert>
            </CardContent>
          </CollapsibleContent>
        </Card>
      </Collapsible>
    </div>
  );
}
