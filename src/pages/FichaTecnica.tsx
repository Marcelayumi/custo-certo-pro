import { useState, useMemo, useEffect } from 'react';
import { Plus, Trash2, FileText, Save, Package, Search, Info, AlertTriangle, Pencil } from 'lucide-react';
import { SecaoCategoriaFicha } from '@/components/ui/SecaoCategoriaFicha';
import { useFichaTecnicaDetail } from '@/hooks/useFichaTecnicaDetail';
import { useFichaTecnicaSave } from '@/hooks/useFichaTecnicaSave';
import { useProductCatalog } from '@/hooks/useProductCatalog';
import type { FichaLegado } from '@/hooks/useTechnicalSheets';
import { useInsumos, isEmbalagemInsumo, nomeFormularioInsumo } from '@/hooks/useInsumos';
import { custoUnitarioDaFicha, fichaDetailParaFormulario, type FichaFormComposicao } from '@/lib/api/fichaTecnicaMappers';
import type { ProdutoListItem } from '@/lib/api/productMappers';
import {
  hintEquivalenciaEmbalagem,
  labelUnidadeEntrada,
  normalizarUnidadeEntradaInsumo,
  opcoesUnidadeEntradaInsumo,
  quantidadeComposicaoParaBase,
  type UnidadeEntradaComposicao,
  unidadeRendimentoParaBase,
} from '@/lib/fichas/quantidadeComposicao';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatarMoeda, formatarCustoUnitario, formatarNomeExibicao, getUnidadeAbreviada, gerarId, getTipoProdutoLabel } from '@/lib/formatters';
import { useNavigate } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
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

const LABEL_INSUMO_PRODUZIDO = 'Insumo Produzido';
const LABEL_INSUMOS_PRODUZIDOS = 'Insumos Produzidos';

type AvisoSalvarFicha = { titulo: string; impacto: string };

const badgeSemantico = {
  positive: 'bg-positive-surface text-positive-surface-foreground border-positive-surface-foreground/30',
  attention: 'bg-attention-surface text-attention-surface-foreground border-attention-surface-foreground/30',
  neutral: 'bg-neutral-surface text-neutral-surface-foreground border-neutral-surface-foreground/30',
  critical: 'bg-critical-surface text-critical-surface-foreground border-critical-surface-foreground/30',
} as const;

function contarLabel(qtd: number, singular: string, plural: string): string {
  return qtd === 1 ? `1 ${singular}` : `${qtd} ${plural}`;
}

type FiltroFicha = 'todos' | 'com-ficha' | 'sem-ficha';

type ProdutoPainelFicha = ProdutoListItem & {
  ficha?: FichaLegado;
  temFicha: boolean;
};

function labelCategoria(categoria: ProdutoListItem['categoria']): string | null {
  if (categoria === 'doce') return 'Doce';
  if (categoria === 'salgado') return 'Salgado';
  return null;
}

function ordenarPendentesPrimeiro<T extends { temFicha: boolean; nome: string }>(lista: T[]): T[] {
  return [...lista].sort((a, b) => {
    if (a.temFicha !== b.temFicha) return a.temFicha ? 1 : -1;
    return a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' });
  });
}

function BadgeSubtotal({ valor }: { valor: number }) {
  return (
    <div className="shrink-0 text-right min-w-[4rem]">
      <p className="text-[10px] text-muted-foreground/70 leading-none mb-0.5">Subtotal</p>
      <span className={`inline-flex px-1.5 py-0.5 rounded text-[11px] font-medium border ${badgeSemantico.neutral}`}>
        {formatarMoeda(valor)}
      </span>
    </div>
  );
}

interface EmbalagemSelecionada {
  tempId: string;
  ingrediente_id: string;
}

function unidadePreparoLabel(unidade?: string | null): string {
  if (!unidade) return 'g';
  const map: Record<string, string> = { g: 'g', ml: 'ml', unidade: 'un' };
  return map[unidade] ?? getUnidadeAbreviada(unidade);
}

export default function FichaTecnica() {
  const { salvarAsync, salvando } = useFichaTecnicaSave();
  const {
    produtos,
    fichas,
    fichasResumo,
    isLoading: loadingProdutos,
  } = useProductCatalog('ficha-tecnica');
  const { insumos, isLoading: loadingInsumos } = useInsumos();
  const navigate = useNavigate();
  
  const [produtoSelecionadoId, setProdutoSelecionadoId] = useState<string>('');
  const [composicao, setComposicao] = useState<FichaFormComposicao[]>([]);
  const [embalagensSelecionadas, setEmbalagensSelecionadas] = useState<EmbalagemSelecionada[]>([]);
  const [alterado, setAlterado] = useState(false);
  const [dialogAberto, setDialogAberto] = useState(false);
  const [busca, setBusca] = useState('');
  const buscaAtiva = busca.trim().length > 0;
  const [modoSemProduto, setModoSemProduto] = useState(false);
  const [tituloTemporario, setTituloTemporario] = useState('');
  const [tempoProducaoMin, setTempoProducaoMin] = useState<number>(0);
  const [feedbackReceita, setFeedbackReceita] = useState<string | null>(null);
  const [dialogAvisosAberto, setDialogAvisosAberto] = useState(false);
  const [avisosSalvar, setAvisosSalvar] = useState<AvisoSalvarFicha[]>([]);
  const [filtroFicha, setFiltroFicha] = useState<FiltroFicha>('todos');

  useEffect(() => {
    if (!feedbackReceita) return;
    const timer = setTimeout(() => setFeedbackReceita(null), 3000);
    return () => clearTimeout(timer);
  }, [feedbackReceita]);

  const mostrarFeedback = (mensagem: string) => setFeedbackReceita(mensagem);

  const produtoSelecionado = useMemo(() => 
    produtos.find(p => p.id === produtoSelecionadoId),
    [produtos, produtoSelecionadoId]
  );

  const fichaDetailQuery = useFichaTecnicaDetail(produtoSelecionadoId, !!produtoSelecionadoId);

  // Separar ingredientes e embalagens (tipoInsumo da API)
  const ingredientesPuros = useMemo(
    () => insumos.filter((i) => !isEmbalagemInsumo(i)),
    [insumos]
  );

  const embalagensDisponiveis = useMemo(
    () => insumos.filter((i) => isEmbalagemInsumo(i)),
    [insumos]
  );

  const preparosDisponiveis = useMemo(() => {
    return produtos
      .filter((p) => p.tipo === 'preparo' && p.id !== produtoSelecionadoId)
      .filter((p) => fichasResumo.some((f) => f.produto_id === p.id))
      .map((p) => {
        const ficha = fichasResumo.find((f) => f.produto_id === p.id);
        return {
          ...p,
          custoUnitario: custoUnitarioDaFicha(ficha, p.rendimento || 1),
        };
      });
  }, [produtos, fichasResumo, produtoSelecionadoId]);

  const produtosElegiveisFicha = useMemo(
    () => produtos.filter((p) => p.tipo !== 'revenda'),
    [produtos],
  );

  const produtosPainel = useMemo<ProdutoPainelFicha[]>(
    () =>
      produtosElegiveisFicha.map((produto) => {
        const ficha = fichas.find((item) => item.produto_id === produto.id);
        return {
          ...produto,
          ficha,
          temFicha: !!ficha,
        };
      }),
    [produtosElegiveisFicha, fichas],
  );

  const { fichasDoces, fichasSalgadas, fichasPreparo, fichasOutros } = useMemo(() => {
    const termo = busca.toLowerCase().trim();
    const porBusca = termo
      ? produtosPainel.filter((p) => p.nome.toLowerCase().includes(termo))
      : produtosPainel;
    const filtrados = porBusca.filter((produto) => {
      if (filtroFicha === 'com-ficha') return produto.temFicha;
      if (filtroFicha === 'sem-ficha') return !produto.temFicha;
      return true;
    });

    return {
      fichasDoces: ordenarPendentesPrimeiro(
        filtrados.filter((p) => p.categoria === 'doce' && p.tipo !== 'preparo'),
      ),
      fichasSalgadas: ordenarPendentesPrimeiro(
        filtrados.filter((p) => p.categoria === 'salgado' && p.tipo !== 'preparo'),
      ),
      fichasPreparo: ordenarPendentesPrimeiro(filtrados.filter((p) => p.tipo === 'preparo')),
      fichasOutros: ordenarPendentesPrimeiro(
        filtrados.filter((p) => p.tipo !== 'preparo' && !p.categoria),
      ),
    };
  }, [produtosPainel, busca, filtroFicha]);

  const progressoFichas = useMemo(() => {
    const total = produtosPainel.length;
    const cadastradas = produtosPainel.filter((produto) => produto.temFicha).length;
    const percentual = total > 0 ? Math.round((cadastradas / total) * 100) : 0;
    return { total, cadastradas, percentual };
  }, [produtosPainel]);

  // Carregar ficha existente via API Java
  useEffect(() => {
    if (!produtoSelecionadoId) return;
    if (fichaDetailQuery.isFetching) return;

    if (fichaDetailQuery.isError) {
      setComposicao([]);
      setEmbalagensSelecionadas([]);
    } else if (fichaDetailQuery.data) {
      const { composicao: composicaoForm, embalagens } = fichaDetailParaFormulario(fichaDetailQuery.data);
      setComposicao(composicaoForm);
      setEmbalagensSelecionadas(embalagens);
    } else {
      setComposicao([]);
      setEmbalagensSelecionadas([]);
    }
    setTempoProducaoMin(Number(produtoSelecionado?.tempo_producao ?? 0));
    setAlterado(false);
    setDialogAberto(true);
  }, [
    produtoSelecionadoId,
    fichaDetailQuery.data,
    fichaDetailQuery.isFetching,
    fichaDetailQuery.isError,
    produtoSelecionado,
  ]);

  const composicaoComCusto = useMemo(() => {
    return composicao.map((item) => {
      if (item.tipo === 'preparo') {
        const preparo = preparosDisponiveis.find((p) => p.id === item.referencia_id)
          ?? produtos.find((p) => p.id === item.referencia_id);
        const ficha = fichasResumo.find((f) => f.produto_id === item.referencia_id);
        const custoUnitario = custoUnitarioDaFicha(ficha, preparo?.rendimento || 1);
        const custoTotal = custoUnitario * item.quantidade;
        return {
          ...item,
          custoTotal,
          preparo,
          unidade: unidadePreparoLabel(preparo?.unidade_rendimento),
        };
      }
      const ingrediente = ingredientesPuros.find((i) => i.id === item.referencia_id)
        || insumos.find((i) => i.id === item.referencia_id);
      const unidadeEntrada = ingrediente
        ? normalizarUnidadeEntradaInsumo(
            item.unidade_entrada,
            ingrediente.unidade_base,
            Number(ingrediente.quantidade_embalagem),
          )
        : undefined;
      const quantidadeBase = ingrediente && unidadeEntrada
        ? quantidadeComposicaoParaBase(
            item.quantidade,
            unidadeEntrada,
            Number(ingrediente.quantidade_embalagem),
          )
        : item.quantidade;
      const custoTotal = ingrediente ? Number(ingrediente.custo_unitario) * quantidadeBase : 0;
      return {
        ...item,
        custoTotal,
        ingrediente,
        unidadeEntrada,
        unidade: ingrediente ? getUnidadeAbreviada(ingrediente.unidade_base) : '',
      };
    });
  }, [composicao, insumos, ingredientesPuros, preparosDisponiveis, produtos, fichasResumo]);

  const insumosPorId = useMemo(
    () =>
      Object.fromEntries(
        insumos.map((ing) => [
          ing.id,
          {
            unidade_base: ing.unidade_base,
            quantidade_embalagem: Number(ing.quantidade_embalagem),
          },
        ]),
      ),
    [insumos],
  );

  const custoTotalComposicao = useMemo(
    () => composicaoComCusto.reduce((acc, item) => acc + item.custoTotal, 0),
    [composicaoComCusto],
  );

  // Calcular custo total das embalagens selecionadas
  const custoEmbalagem = useMemo(() => {
    return embalagensSelecionadas.reduce((acc, emb) => {
      const ing = insumos.find(i => i.id === emb.ingrediente_id);
      return acc + (ing ? Number(ing.custo_unitario) : 0);
    }, 0);
  }, [embalagensSelecionadas, insumos]);

  const custoTotalReceita = custoTotalComposicao + custoEmbalagem;
  const rendimento = produtoSelecionado?.tipo === 'preparo'
    ? (produtoSelecionado?.rendimento || 1)
    : (produtoSelecionado?.rendimento || 1);
  const custoUnitario = custoTotalReceita / rendimento;

  const composicaoValida = useMemo(
    () => composicao.filter((i) => i.referencia_id && i.quantidade > 0),
    [composicao],
  );
  const embalagensValidas = useMemo(
    () => embalagensSelecionadas.filter((e) => e.ingrediente_id),
    [embalagensSelecionadas],
  );
  const custoCalculadoValido = custoTotalReceita > 0 && composicaoValida.length > 0;

  const resumoFichas = useMemo(() => {
    const cadastradas = produtosPainel.filter((produto) => produto.temFicha).length;
    const pendentes = produtosPainel.length - cadastradas;

    if (produtosPainel.length === 0) return '';
    if (pendentes === 0) {
      return cadastradas === 1
        ? 'Você possui 1 ficha cadastrada. Todos os produtos produzidos possuem ficha técnica.'
        : `Você possui ${cadastradas} fichas cadastradas. Todos os produtos produzidos possuem ficha técnica.`;
    }

    const trechoCadastradas =
      cadastradas === 1 ? '1 ficha cadastrada' : `${cadastradas} fichas cadastradas`;
    const trechoPendentes =
      pendentes === 1
        ? '1 produto aguardando ficha técnica'
        : `${pendentes} produtos aguardando ficha técnica`;

    return `Você possui ${trechoCadastradas} e ${trechoPendentes}.`;
  }, [produtosPainel]);

  const adicionarIngrediente = () => {
    if (ingredientesPuros.length === 0) return;
    setComposicao((prev) => [...prev, {
      tempId: gerarId(),
      tipo: 'ingrediente',
      referencia_id: '',
      quantidade: 0,
    }]);
    setAlterado(true);
    mostrarFeedback('Ingrediente adicionado.');
  };

  const adicionarPreparo = () => {
    if (preparosDisponiveis.length === 0) return;
    setComposicao((prev) => [...prev, {
      tempId: gerarId(),
      tipo: 'preparo',
      referencia_id: '',
      quantidade: 0,
    }]);
    setAlterado(true);
    mostrarFeedback(`${LABEL_INSUMO_PRODUZIDO} adicionado.`);
  };

  const removerComposicao = (tempId: string) => {
    setComposicao(composicao.filter((item) => item.tempId !== tempId));
    setAlterado(true);
    mostrarFeedback('Item removido. Custo atualizado automaticamente.');
  };

  const atualizarComposicao = (
    tempId: string,
    campo: 'referencia_id' | 'quantidade' | 'unidade_entrada',
    valor: string | number,
  ) => {
    setComposicao((prev) =>
      prev.map((item) => {
        if (item.tempId !== tempId) return item;
        if (campo === 'referencia_id') {
          const novoRef = String(valor);
          if (item.tipo === 'ingrediente') {
            const ing = ingredientesPuros.find((i) => i.id === novoRef)
              || insumos.find((i) => i.id === novoRef);
            return {
              ...item,
              referencia_id: novoRef,
              unidade_entrada: ing?.unidade_base ?? 'g',
            };
          }
          const prep = preparosDisponiveis.find((p) => p.id === novoRef);
          return {
            ...item,
            referencia_id: novoRef,
            unidade_entrada: unidadeRendimentoParaBase(prep?.unidade_rendimento),
          };
        }
        if (campo === 'unidade_entrada') {
          return { ...item, unidade_entrada: valor as UnidadeEntradaComposicao };
        }
        return { ...item, [campo]: valor };
      }),
    );
    setAlterado(true);
    if (campo === 'quantidade' || campo === 'referencia_id' || campo === 'unidade_entrada') {
      mostrarFeedback('Custo atualizado automaticamente.');
    }
  };

  const adicionarEmbalagem = () => {
    setEmbalagensSelecionadas(prev => [...prev, {
      tempId: gerarId(),
      ingrediente_id: '',
    }]);
    setAlterado(true);
    mostrarFeedback('Embalagem adicionada.');
  };

  const removerEmbalagem = (tempId: string) => {
    setEmbalagensSelecionadas(prev => prev.filter(e => e.tempId !== tempId));
    setAlterado(true);
    mostrarFeedback('Embalagem removida. Custo atualizado automaticamente.');
  };

  const atualizarEmbalagem = (tempId: string, ingrediente_id: string) => {
    setEmbalagensSelecionadas(prev => prev.map(e => 
      e.tempId === tempId ? { ...e, ingrediente_id } : e
    ));
    setAlterado(true);
    mostrarFeedback('Custo atualizado automaticamente.');
  };

  const coletarAvisosSalvar = (): AvisoSalvarFicha[] => {
    const avisos: AvisoSalvarFicha[] = [];

    if (!tempoProducaoMin || tempoProducaoMin <= 0) {
      avisos.push({
        titulo: 'Tempo de produção',
        impacto: 'Sem essa informação o custo de mão de obra poderá não ser considerado.',
      });
    }

    if (embalagensDisponiveis.length > 0 && embalagensValidas.length === 0) {
      avisos.push({
        titulo: 'Embalagem',
        impacto: 'Sem embalagem o custo final do produto poderá ficar menor que o real.',
      });
    }

    if (produtoSelecionado?.tipo === 'receita' && rendimento <= 1) {
      avisos.push({
        titulo: 'Quantidade produzida',
        impacto: 'Sem essa informação o custo por unidade poderá ficar impreciso.',
      });
    }

    if (produtoSelecionado?.tipo === 'preparo' && (!rendimento || rendimento <= 0)) {
      avisos.push({
        titulo: 'Quantidade produzida',
        impacto: 'Sem essa informação o custo por unidade do insumo produzido poderá ficar impreciso.',
      });
    }

    return avisos;
  };

  const handleSalvar = async () => {
    if (!produtoSelecionadoId || !produtoSelecionado) return;

    const composicaoValidaSave = composicao.filter((item) => item.referencia_id && item.quantidade > 0);
    const embalagensValidasSave = embalagensSelecionadas.filter((e) => e.ingrediente_id);

    if (composicaoValidaSave.length === 0 && embalagensValidasSave.length === 0) return;

    const avisos = coletarAvisosSalvar();
    if (avisos.length > 0) {
      setAvisosSalvar(avisos);
      setDialogAvisosAberto(true);
      return;
    }

    await executarSalvar();
  };

  const executarSalvar = async () => {
    if (!produtoSelecionadoId || !produtoSelecionado) return;

    const composicaoValidaSave = composicao.filter((item) => item.referencia_id && item.quantidade > 0);
    const embalagensValidasSave = embalagensSelecionadas.filter((e) => e.ingrediente_id);

    if (composicaoValidaSave.length === 0 && embalagensValidasSave.length === 0) return;

    const tempoMinutos = Math.max(0, Math.floor(Number(tempoProducaoMin) || 0));

    try {
      await salvarAsync({
        produto_id: produtoSelecionadoId,
        produto: produtoSelecionado,
        composicao: composicaoValidaSave,
        embalagens: embalagensValidasSave,
        custo_embalagem: custoEmbalagem,
        tempo_producao: tempoMinutos,
        insumosPorId,
      });
      setAlterado(false);
      setDialogAvisosAberto(false);
      setDialogAberto(false);
      setProdutoSelecionadoId('');
    } catch {
      // Mantém o diálogo aberto para correção
    }
  };

  const abrirFicha = (produtoId: string) => {
    setModoSemProduto(false);
    setProdutoSelecionadoId(produtoId);
  };

  const abrirFichaSemProduto = () => {
    setModoSemProduto(true);
    setProdutoSelecionadoId('');
    setComposicao([]);
    setEmbalagensSelecionadas([]);
    setAlterado(false);
    setDialogAberto(true);
  };

  const fecharDialog = () => {
    setDialogAberto(false);
    setProdutoSelecionadoId('');
    setComposicao([]);
    setEmbalagensSelecionadas([]);
    setAlterado(false);
    setModoSemProduto(false);
    setTituloTemporario('');
  };

  const renderFichaCard = (produto: ProdutoPainelFicha) => {
    const isPreparo = produto.tipo === 'preparo';
    const categoriaLabel = labelCategoria(produto.categoria);
    const fichaResumo = fichasResumo.find((f) => f.produto_id === produto.id);
    const custoTotal = Number(produto.ficha?.custo_total ?? fichaResumo?.custo_total ?? 0);
    const custoUnitario = custoUnitarioDaFicha(fichaResumo ?? produto.ficha, produto.rendimento || 1);
    const precoVenda = Number(produto.preco_venda);
    const lucroUnitario =
      !isPreparo && precoVenda > 0 && custoUnitario > 0 ? precoVenda - custoUnitario : null;
    const margemPercentual =
      lucroUnitario != null && precoVenda > 0
        ? (lucroUnitario / precoVenda) * 100
        : null;
    const margemCor =
      margemPercentual == null
        ? 'text-muted-foreground'
        : margemPercentual >= 30
          ? 'text-positive-surface-foreground'
          : margemPercentual >= 10
            ? 'text-attention-surface-foreground'
            : 'text-critical-surface-foreground';
    const statusLabel = produto.temFicha ? '✓ Ficha cadastrada' : 'Ficha técnica pendente';
    const statusClasse = produto.temFicha ? badgeSemantico.positive : badgeSemantico.attention;

    return (
      <Card
        key={produto.id}
        className={`animate-fade-in cursor-pointer transition-all hover:shadow-md hover:border-primary/50 ${
          produto.temFicha ? '' : 'border-attention-surface-foreground/30'
        }`}
        onClick={() => abrirFicha(produto.id)}
      >
        <CardContent className="pt-4 pb-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0 space-y-2">
              <p className="font-medium truncate">{formatarNomeExibicao(produto.nome)}</p>

              <div className="flex flex-wrap items-center gap-1.5">
                {categoriaLabel && (
                  <Badge
                    variant="outline"
                    className={`text-[10px] font-normal whitespace-nowrap ${badgeSemantico.neutral}`}
                  >
                    {categoriaLabel}
                  </Badge>
                )}
                <Badge
                  variant="outline"
                  className={`text-[10px] font-normal whitespace-nowrap ${badgeSemantico.neutral}`}
                >
                  {isPreparo ? LABEL_INSUMO_PRODUZIDO : 'Produzido'}
                </Badge>
                <Badge
                  variant="outline"
                  className={`text-[10px] font-normal whitespace-nowrap ${statusClasse}`}
                >
                  {statusLabel}
                </Badge>
              </div>

              {produto.temFicha ? (
                <div className="space-y-1.5 pt-0.5">
                  {custoTotal > 0 && (
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-xs text-muted-foreground">Custo total da ficha</span>
                      <span className="text-sm font-semibold">{formatarMoeda(custoTotal)}</span>
                    </div>
                  )}
                  {custoUnitario > 0 && (
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-xs text-muted-foreground">
                        {isPreparo ? 'Custo por unidade de rendimento' : 'Custo por unidade'}
                      </span>
                      <span className="text-sm font-medium">{formatarCustoUnitario(custoUnitario)}</span>
                    </div>
                  )}
                  {lucroUnitario != null && margemPercentual != null && (
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-xs text-muted-foreground">Lucro / margem</span>
                      <span className={`text-sm font-semibold ${margemCor}`}>
                        {formatarMoeda(lucroUnitario)} ({margemPercentual.toFixed(0)}%)
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <div className={`rounded-lg border px-3 py-3 text-sm ${badgeSemantico.attention}`}>
                  <p className="font-medium">Este produto ainda não possui ficha técnica cadastrada.</p>
                  <p className="mt-1 text-xs">
                    Crie a ficha para calcular corretamente o custo de produção e liberar a precificação.
                  </p>
                </div>
              )}
            </div>

            <div className="shrink-0" onClick={(e) => e.stopPropagation()}>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => abrirFicha(produto.id)}
                aria-label={produto.temFicha ? 'Editar ficha técnica' : 'Criar ficha técnica'}
              >
                <Pencil size={16} />
              </Button>
            </div>
          </div>

          <div className="pt-3 mt-3 border-t border-border" onClick={(e) => e.stopPropagation()}>
            <Button
              variant="outline"
              size="sm"
              className="w-full text-xs border-attention-surface-foreground/40 bg-background text-attention-surface-foreground hover:bg-attention-surface hover:text-attention-surface-foreground"
              onClick={() => abrirFicha(produto.id)}
            >
              <FileText size={14} className="mr-2" />
              {produto.temFicha ? 'Editar ficha técnica' : 'Criar ficha técnica'}
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  };

  const loadingFichaDetalhe =
    !!produtoSelecionadoId && fichaDetailQuery.isFetching;

  if (loadingProdutos || loadingInsumos) {
    return (
      <div className="space-y-6 animate-fade-in">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (produtosElegiveisFicha.length === 0) {
    return (
      <div className="space-y-6 animate-fade-in">
        <h1 className="page-header">Ficha Técnica</h1>
        <EmptyState
          icon={Package}
          titulo="Nenhum produto para ficha técnica"
          descricao="Cadastre produtos do tipo produzido (unitário ou por lote) para montar fichas técnicas. Produtos de revenda não precisam de ficha técnica."
          acao={{
            label: 'Ir para Produtos',
            onClick: () => navigate('/produtos'),
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="page-header mb-0">Ficha Técnica</h1>
          <p className="text-sm text-muted-foreground mt-1">Monte suas fichas técnicas e acompanhe o custo de produção dos seus produtos.</p>
        </div>
      </div>

      {resumoFichas && (
        <p className="text-sm text-muted-foreground">{resumoFichas}</p>
      )}

      {progressoFichas.total > 0 && (
        <div className="rounded-xl border border-neutral-surface-foreground/20 bg-neutral-surface/30 px-4 py-4">
          <div className="mb-2 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm font-semibold text-foreground">Progresso das fichas técnicas</p>
            <p className="text-sm font-medium text-foreground">{progressoFichas.percentual}%</p>
          </div>
          <Progress value={progressoFichas.percentual} className="h-2" />
          <p className="mt-2 text-xs text-muted-foreground">
            {progressoFichas.cadastradas} de {progressoFichas.total}{' '}
            {progressoFichas.total === 1 ? 'produto configurado' : 'produtos configurados'}
          </p>
        </div>
      )}

      {/* Seletor de Produto para criar nova ficha técnica */}
      <Card className="border-neutral-surface-foreground/20">
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <CardTitle className="text-lg">Criar ou editar ficha técnica</CardTitle>
          <Button
            variant="outline"
            size="sm"
            className="border-attention-surface-foreground/40 bg-background text-attention-surface-foreground hover:bg-attention-surface hover:text-attention-surface-foreground"
            onClick={abrirFichaSemProduto}
          >
            <Plus size={16} className="mr-2" />
            Nova ficha técnica
          </Button>
        </CardHeader>
        <CardContent>
          <SearchableSelect
            value=""
            onValueChange={(id) => abrirFicha(id)}
            className="max-w-md"
            placeholder="Buscar produto..."
            emptyMessage="Nenhum produto encontrado."
            options={produtosElegiveisFicha.map((produto) => {
              const temFicha = fichas.some((f) => f.produto_id === produto.id);
              const nome = formatarNomeExibicao(produto.nome);
              return {
                value: produto.id,
                label: nome,
                keywords: getTipoProdutoLabel(produto.tipo),
                content: (
                  <span className="flex items-center gap-2">
                    <span>{nome}</span>
                    <Badge variant="outline" className="text-xs">
                      {getTipoProdutoLabel(produto.tipo).split(' ')[0]}
                    </Badge>
                    {temFicha && (
                      <Badge variant="outline" className={`text-xs ${badgeSemantico.positive}`}>✓</Badge>
                    )}
                  </span>
                ),
              };
            })}
          />
        </CardContent>
      </Card>

      <div className="space-y-4">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground" size={18} />
          <Input
            placeholder="Buscar produto ou ficha técnica..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="pl-10 bg-background"
          />
        </div>

        <Tabs value={filtroFicha} onValueChange={(value) => setFiltroFicha(value as FiltroFicha)}>
          <TabsList>
            <TabsTrigger value="todos">
              Todos
              <Badge variant="outline" className="ml-2">{produtosPainel.length}</Badge>
            </TabsTrigger>
            <TabsTrigger value="com-ficha">
              Com ficha
              <Badge variant="outline" className="ml-2">
                {produtosPainel.filter((produto) => produto.temFicha).length}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="sem-ficha">
              Sem ficha
              <Badge variant="outline" className="ml-2">
                {produtosPainel.filter((produto) => !produto.temFicha).length}
              </Badge>
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {fichasDoces.length > 0 ||
      fichasSalgadas.length > 0 ||
      fichasPreparo.length > 0 ||
      fichasOutros.length > 0 ? (
        <div className="space-y-10">
          {fichasDoces.length > 0 && (
            <SecaoCategoriaFicha
              categoria="doce"
              quantidade={fichasDoces.length}
              itens={fichasDoces}
              buscaAtiva={buscaAtiva}
              renderItem={renderFichaCard}
              getItemKey={(produto) => produto.id}
            />
          )}

          {fichasSalgadas.length > 0 && (
            <SecaoCategoriaFicha
              categoria="salgado"
              quantidade={fichasSalgadas.length}
              itens={fichasSalgadas}
              buscaAtiva={buscaAtiva}
              renderItem={renderFichaCard}
              getItemKey={(produto) => produto.id}
            />
          )}

          {fichasPreparo.length > 0 && (
            <SecaoCategoriaFicha
              categoria="preparo"
              quantidade={fichasPreparo.length}
              itens={fichasPreparo}
              buscaAtiva={buscaAtiva}
              renderItem={renderFichaCard}
              getItemKey={(produto) => produto.id}
            />
          )}

          {fichasOutros.length > 0 && (
            <SecaoCategoriaFicha
              categoria="outros"
              quantidade={fichasOutros.length}
              itens={fichasOutros}
              buscaAtiva={buscaAtiva}
              renderItem={renderFichaCard}
              getItemKey={(produto) => produto.id}
            />
          )}
        </div>
      ) : (
        <div className="text-center py-8 text-muted-foreground">
          <Search size={32} className="mx-auto mb-2 opacity-50" />
          <p>Nenhum produto encontrado para os filtros atuais.</p>
        </div>
      )}

      {/* Dialog de edição da ficha técnica */}
      <Dialog open={dialogAberto} onOpenChange={(open) => { if (!open) fecharDialog(); }}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-2 shrink-0">
            <DialogTitle>Monte sua ficha técnica</DialogTitle>
            <DialogDescription>
              {produtoSelecionado ? formatarNomeExibicao(produtoSelecionado.nome) : tituloTemporario || 'Selecione um produto para vincular e salvar'}
            </DialogDescription>
          </DialogHeader>

          {feedbackReceita && (
            <p className="text-xs text-muted-foreground animate-fade-in px-6 -mt-1">{feedbackReceita}</p>
          )}

          <div className="flex-1 overflow-y-auto px-6 py-2 space-y-6">
            {loadingFichaDetalhe && (
              <div className="space-y-3">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-32 w-full" />
                <Skeleton className="h-24 w-full" />
              </div>
            )}
            {!loadingFichaDetalhe && (
            <>
            {!produtoSelecionado && (
              <Card className="border-neutral-surface-foreground/20 bg-neutral-surface/40">
                <CardContent className="py-4 space-y-3">
                  <p className="text-sm text-muted-foreground">
                    Você pode montar a ficha técnica antes de vincular a um produto. Para salvar,
                    selecione o produto quando ele estiver cadastrado.
                  </p>
                  <div className="grid gap-3 md:grid-cols-[minmax(0,2fr)_minmax(0,2fr)]">
                    <div>
                      <p className="text-xs font-medium text-muted-foreground mb-1">
                        Nome da ficha técnica (opcional)
                      </p>
                      <Input
                        placeholder="Ex: Base de Açaí 1L"
                        value={tituloTemporario}
                        onChange={(e) => setTituloTemporario(e.target.value)}
                        className="bg-background"
                      />
                    </div>
                    {produtosElegiveisFicha.length > 0 && (
                      <div>
                        <p className="text-xs font-medium text-muted-foreground mb-1">
                          Vincular a um produto
                        </p>
                        <SearchableSelect
                          value={produtoSelecionadoId}
                          onValueChange={(id) => setProdutoSelecionadoId(id)}
                          placeholder="Buscar produto para vincular..."
                          emptyMessage="Nenhum produto encontrado."
                          options={produtosElegiveisFicha.map((produto) => {
                            const nome = formatarNomeExibicao(produto.nome);
                            return {
                              value: produto.id,
                              label: nome,
                              keywords: getTipoProdutoLabel(produto.tipo),
                              content: (
                                <span className="flex items-center gap-2">
                                  <span>{nome}</span>
                                  <Badge variant="outline" className={`text-xs ${badgeSemantico.neutral}`}>
                                    {getTipoProdutoLabel(produto.tipo).split(' ')[0]}
                                  </Badge>
                                </span>
                              ),
                            };
                          })}
                        />
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}

            {produtoSelecionado?.tipo === 'receita' && (
              <Card className="border-neutral-surface-foreground/20 bg-neutral-surface/40">
                <CardContent className="py-4">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="text-muted-foreground">Esta ficha técnica rende</span>
                    <span className="font-semibold text-neutral-surface-foreground">{rendimento} unidades</span>
                    <span className="text-muted-foreground">(configure em Produtos)</span>
                  </div>
                </CardContent>
              </Card>
            )}

            {produtoSelecionado?.tipo === 'preparo' && (
              <Card className="border-neutral-surface-foreground/20 bg-neutral-surface/40">
                <CardContent className="py-4">
                  <div className="flex items-center gap-2 text-sm flex-wrap">
                    <Badge variant="outline" className={`text-xs ${badgeSemantico.neutral}`}>{LABEL_INSUMO_PRODUZIDO}</Badge>
                    <span className="text-muted-foreground">Este insumo produzido rende</span>
                    <span className="font-semibold text-neutral-surface-foreground">
                      {rendimento} {unidadePreparoLabel(produtoSelecionado.unidade_rendimento)}
                    </span>
                    <span className="text-muted-foreground">(configure em Produtos)</span>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Ingredientes e Insumos Produzidos */}
            <Card className="border-neutral-surface-foreground/20">
              <CardHeader className="flex flex-row items-center justify-between pb-2 gap-2">
                <CardTitle className="text-base">Ingredientes e {LABEL_INSUMOS_PRODUZIDOS}</CardTitle>
                <div className="flex gap-2 shrink-0 flex-wrap justify-end">
                  <Button
                    variant="outline"
                    size="sm"
                    className="border-attention-surface-foreground/40 bg-background text-attention-surface-foreground hover:bg-attention-surface hover:text-attention-surface-foreground"
                    onClick={adicionarIngrediente}
                    disabled={ingredientesPuros.length === 0}
                  >
                    <Plus size={16} className="mr-1" />
                    Ingrediente
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="border-attention-surface-foreground/40 bg-background text-attention-surface-foreground hover:bg-attention-surface hover:text-attention-surface-foreground"
                    onClick={adicionarPreparo}
                    disabled={preparosDisponiveis.length === 0}
                  >
                    <Plus size={16} className="mr-1" />
                    {LABEL_INSUMO_PRODUZIDO}
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className={`flex items-start gap-2 p-3 rounded-lg border text-xs ${badgeSemantico.neutral}`}>
                  <Info size={14} className="mt-0.5 shrink-0" />
                  <span>
                    Utilize {LABEL_INSUMOS_PRODUZIDOS.toLowerCase()} para reaproveitar preparações feitas anteriormente,
                    como recheios, massas, caldas, molhos e cremes. Isso evita cadastrar os mesmos ingredientes diversas
                    vezes e mantém os custos atualizados automaticamente.
                    {' '}Para ingredientes com embalagem cadastrada, você pode informar a quantidade em gramas/ml/unidades
                    ou diretamente em embalagens — o sistema converte automaticamente.
                  </span>
                </div>
                {ingredientesPuros.length === 0 && preparosDisponiveis.length === 0 ? (
                  <EmptyState
                    icon={FileText}
                    titulo="Nada para adicionar ainda"
                    descricao={`Cadastre ingredientes ou crie ${LABEL_INSUMOS_PRODUZIDOS.toLowerCase()} em Produtos para montar esta ficha técnica.`}
                    acao={{
                      label: 'Ir para Produtos',
                      onClick: () => navigate('/produtos'),
                    }}
                  />
                ) : composicao.length === 0 ? (
                  <EmptyState
                    icon={FileText}
                    titulo="Ficha técnica vazia"
                    descricao={`Adicione ingredientes ou ${LABEL_INSUMOS_PRODUZIDOS.toLowerCase()} que você usa nesta produção.`}
                    acao={{
                      label: 'Adicionar ingrediente',
                      onClick: adicionarIngrediente,
                    }}
                  />
                ) : (
                  <div className="space-y-3">
                    {composicaoComCusto.map((item) => {
                      const itemInvalido = !item.referencia_id && item.quantidade > 0;
                      return (
                        <div
                          key={item.tempId}
                          className={`flex items-center gap-2 p-2 rounded-lg ${
                            itemInvalido
                              ? 'bg-critical-surface/30 border border-critical-surface-foreground/30'
                              : 'bg-neutral-surface/40 border border-neutral-surface-foreground/15'
                          }`}
                        >
                          <div className="flex-1 min-w-0 space-y-1">
                            {item.tipo === 'preparo' && (
                              <Badge variant="outline" className={`text-[10px] h-5 max-w-full truncate ${badgeSemantico.neutral}`}>
                                {LABEL_INSUMO_PRODUZIDO}
                              </Badge>
                            )}
                            <SearchableSelect
                              value={item.referencia_id}
                              onValueChange={(valor) => atualizarComposicao(item.tempId, 'referencia_id', valor)}
                              placeholder={
                                item.tipo === 'preparo'
                                  ? `Buscar ${LABEL_INSUMO_PRODUZIDO.toLowerCase()}...`
                                  : 'Buscar ingrediente...'
                              }
                              emptyMessage={
                                item.tipo === 'preparo'
                                  ? `Nenhum ${LABEL_INSUMO_PRODUZIDO.toLowerCase()} encontrado.`
                                  : 'Nenhum ingrediente encontrado.'
                              }
                              options={
                                item.tipo === 'preparo'
                                  ? preparosDisponiveis.map((prep) => {
                                      const nome = formatarNomeExibicao(prep.nome);
                                      const unidade = unidadePreparoLabel(prep.unidade_rendimento);
                                      return {
                                        value: prep.id,
                                        label: nome,
                                        keywords: `${unidade} ${prep.custoUnitario}`,
                                        content: (
                                          <span>
                                            {nome} ({formatarCustoUnitario(prep.custoUnitario)}/{unidade})
                                          </span>
                                        ),
                                      };
                                    })
                                  : ingredientesPuros.map((ing) => {
                                      const nome = formatarNomeExibicao(nomeFormularioInsumo(ing.nome));
                                      const unidade = getUnidadeAbreviada(ing.unidade_base);
                                      return {
                                        value: ing.id,
                                        label: nome,
                                        keywords: unidade,
                                        content: (
                                          <span>
                                            {nome} ({formatarCustoUnitario(Number(ing.custo_unitario))}/{unidade})
                                          </span>
                                        ),
                                      };
                                    })
                              }
                            />
                          </div>
                          <div className="flex flex-col items-end gap-0.5 shrink-0">
                            <div className="flex items-center gap-1">
                              <Input
                                type="number"
                                placeholder="Qtd"
                                value={item.quantidade || ''}
                                onChange={(e) => atualizarComposicao(item.tempId, 'quantidade', Number(e.target.value))}
                                className="bg-background w-20"
                                min={0}
                                step="any"
                              />
                              {item.tipo === 'ingrediente' && item.ingrediente ? (
                                (() => {
                                  const opcoes = opcoesUnidadeEntradaInsumo(
                                    item.ingrediente.unidade_base,
                                    Number(item.ingrediente.quantidade_embalagem),
                                  );
                                  const unidadeAtual = item.unidadeEntrada ?? item.ingrediente.unidade_base;
                                  if (opcoes.length > 1) {
                                    return (
                                      <Select
                                        value={unidadeAtual}
                                        onValueChange={(valor) =>
                                          atualizarComposicao(item.tempId, 'unidade_entrada', valor)
                                        }
                                      >
                                        <SelectTrigger className="h-9 w-[7.25rem] bg-background text-xs">
                                          <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent className="bg-popover border shadow-lg z-50">
                                          {opcoes.map((op) => (
                                            <SelectItem key={op} value={op}>
                                              {labelUnidadeEntrada(op)}
                                            </SelectItem>
                                          ))}
                                        </SelectContent>
                                      </Select>
                                    );
                                  }
                                  return (
                                    <span className="text-xs font-medium text-muted-foreground min-w-[1.75rem]">
                                      {item.unidade}
                                    </span>
                                  );
                                })()
                              ) : item.unidade ? (
                                <span className="text-xs font-medium text-muted-foreground min-w-[1.75rem]">
                                  {item.unidade}
                                </span>
                              ) : null}
                            </div>
                            {item.tipo === 'ingrediente'
                              && item.ingrediente
                              && item.unidadeEntrada === 'embalagem'
                              && item.quantidade > 0 && (
                              <span className="text-[10px] text-muted-foreground whitespace-nowrap">
                                {hintEquivalenciaEmbalagem(
                                  item.quantidade,
                                  Number(item.ingrediente.quantidade_embalagem),
                                  item.ingrediente.unidade_base,
                                )}
                              </span>
                            )}
                          </div>
                          <BadgeSubtotal valor={item.custoTotal} />
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-foreground shrink-0"
                            onClick={() => removerComposicao(item.tempId)}
                            aria-label="Remover item"
                          >
                            <Trash2 size={16} />
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Embalagens */}
            <Card className="border-neutral-surface-foreground/20">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-base">Embalagens</CardTitle>
                <Button
                  variant="outline"
                  size="sm"
                  className="border-attention-surface-foreground/40 bg-background text-attention-surface-foreground hover:bg-attention-surface hover:text-attention-surface-foreground"
                  onClick={adicionarEmbalagem}
                  disabled={embalagensDisponiveis.length === 0}
                >
                  <Plus size={16} className="mr-2" />
                  Adicionar
                </Button>
              </CardHeader>
              <CardContent className="space-y-3">
                {embalagensDisponiveis.length === 0 && (
                  <div className={`flex items-start gap-2 p-3 rounded-lg border text-xs ${badgeSemantico.attention}`}>
                    <Info size={14} className="mt-0.5 shrink-0" />
                    <span>
                      Ainda não existem embalagens cadastradas para utilizar nesta ficha técnica.
                      Cadastre uma embalagem na área <strong>Ingredientes e Embalagens</strong> para adicioná-la aqui.
                    </span>
                  </div>
                )}

                {embalagensDisponiveis.length === 0 ? (
                  <div className="text-center py-4 space-y-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="border-attention-surface-foreground/40 bg-background text-attention-surface-foreground hover:bg-attention-surface hover:text-attention-surface-foreground"
                      onClick={() => navigate('/ingredientes')}
                    >
                      <Package size={14} className="mr-2" />
                      Cadastrar embalagem
                    </Button>
                  </div>
                ) : embalagensSelecionadas.length === 0 ? (
                  <p className="text-center py-4 text-sm text-muted-foreground">
                    Nenhuma embalagem adicionada. Toque em Adicionar para incluir na ficha técnica.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {embalagensSelecionadas.map((emb) => {
                      const ing = insumos.find(i => i.id === emb.ingrediente_id);
                      const custoUnit = ing ? Number(ing.custo_unitario) : 0;
                      const embInvalida = !emb.ingrediente_id;
                      return (
                        <div
                          key={emb.tempId}
                          className={`flex items-center gap-2 p-2 rounded-lg ${
                            embInvalida
                              ? 'bg-critical-surface/30 border border-critical-surface-foreground/30'
                              : 'bg-neutral-surface/40 border border-neutral-surface-foreground/15'
                          }`}
                        >
                          <div className="flex-1 min-w-0">
                            <SearchableSelect
                              value={emb.ingrediente_id}
                              onValueChange={(valor) => atualizarEmbalagem(emb.tempId, valor)}
                              placeholder="Buscar embalagem..."
                              emptyMessage="Nenhuma embalagem encontrada."
                              options={embalagensDisponiveis.map((e) => {
                                const nome = formatarNomeExibicao(nomeFormularioInsumo(e.nome));
                                return {
                                  value: e.id,
                                  label: nome,
                                  content: (
                                    <span>
                                      {nome} — {formatarMoeda(Number(e.custo_unitario))}
                                    </span>
                                  ),
                                };
                              })}
                            />
                          </div>
                          {ing && (
                            <span className="text-xs font-medium text-muted-foreground shrink-0">1 un</span>
                          )}
                          <BadgeSubtotal valor={custoUnit} />
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-foreground shrink-0"
                            onClick={() => removerEmbalagem(emb.tempId)}
                            aria-label="Remover embalagem"
                          >
                            <Trash2 size={16} />
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Tempo de produção */}
            <Card className="border-neutral-surface-foreground/20">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Tempo de produção</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <p className="text-xs text-muted-foreground">
                  Quanto tempo, em média, você leva para produzir esta ficha técnica do início ao fim.
                </p>
                <div className="flex items-center gap-2 max-w-xs">
                  <Input
                    type="number"
                    min={0}
                    value={tempoProducaoMin || ''}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setTempoProducaoMin(Number.isNaN(v) ? 0 : v);
                      setAlterado(true);
                    }}
                    className="bg-background"
                    placeholder="Ex: 45"
                  />
                  <span className="text-xs text-muted-foreground whitespace-nowrap">minutos</span>
                </div>
              </CardContent>
            </Card>

            {/* Resumo */}
            <Card className="border-neutral-surface-foreground/25 shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Resumo da ficha técnica</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex justify-between items-start gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Ingredientes e insumos produzidos</p>
                    <p className="text-xs text-muted-foreground/80">{contarLabel(composicaoValida.length, 'item', 'itens')}</p>
                  </div>
                  <span className="font-semibold text-neutral-surface-foreground">{formatarMoeda(custoTotalComposicao)}</span>
                </div>

                <div className="flex justify-between items-start gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Embalagens</p>
                    <p className="text-xs text-muted-foreground/80">{contarLabel(embalagensValidas.length, 'item', 'itens')}</p>
                  </div>
                  <span className="font-semibold text-neutral-surface-foreground">{formatarMoeda(custoEmbalagem)}</span>
                </div>

                <div className="flex justify-between items-center pt-2 border-t border-neutral-surface-foreground/20">
                  <span className="text-sm font-semibold text-foreground">Total da ficha técnica</span>
                  <span className="text-lg font-bold text-foreground">{formatarMoeda(custoTotalReceita)}</span>
                </div>

                {tempoProducaoMin > 0 && (
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-muted-foreground">Tempo de produção</span>
                    <span className="font-medium text-neutral-surface-foreground">{tempoProducaoMin} min</span>
                  </div>
                )}

                {composicaoValida.length === 0 && composicao.length > 0 && (
                  <p className={`text-xs px-3 py-2 rounded-lg border ${badgeSemantico.critical}`}>
                    Adicione pelo menos um ingrediente com quantidade para calcular o custo.
                  </p>
                )}

                <div className="rounded-xl border border-neutral-surface-foreground/30 bg-neutral-surface/50 px-4 py-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-1">
                    {produtoSelecionado?.tipo === 'preparo' ? 'Custo por unidade de rendimento' : 'Custo por unidade'}
                  </p>
                  <p className={`text-3xl font-bold ${
                    custoCalculadoValido ? 'text-foreground' : 'text-muted-foreground'
                  }`}>
                    {formatarMoeda(custoUnitario)}
                  </p>
                  {rendimento > 1 && produtoSelecionado?.tipo !== 'preparo' && (
                    <p className="text-xs text-muted-foreground mt-1">
                      Rendimento: {rendimento} un — {formatarMoeda(custoTotalReceita)} ÷ {rendimento}
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
            </>
            )}
          </div>

          <DialogFooter className="px-6 py-4 border-t shrink-0 gap-2 sm:justify-end">
            <Button variant="outline" onClick={fecharDialog} disabled={salvando}>
              Cancelar
            </Button>
            <Button
              onClick={handleSalvar}
              disabled={!alterado || salvando || !produtoSelecionadoId || composicaoValida.length === 0}
            >
              <Save size={16} className="mr-2" />
              {salvando ? 'Salvando...' : 'Salvar ficha técnica'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={dialogAvisosAberto} onOpenChange={setDialogAvisosAberto}>
        <AlertDialogContent className="bg-card sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Algumas informações ainda não foram preenchidas</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-4 text-sm text-muted-foreground pt-1">
                <p>
                  Sua ficha técnica pode ser salva normalmente. Porém algumas informações importantes ficaram em branco
                  e isso poderá reduzir a precisão da precificação.
                </p>
                <ul className="space-y-3">
                  {avisosSalvar.map((aviso) => (
                    <li key={aviso.titulo} className="flex gap-2 text-left">
                      <AlertTriangle className="h-4 w-4 shrink-0 text-attention-surface-foreground mt-0.5" />
                      <div>
                        <p className="font-medium text-foreground">{aviso.titulo}</p>
                        <p className="text-xs">{aviso.impacto}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-2">
            <AlertDialogCancel>Voltar e preencher</AlertDialogCancel>
            <AlertDialogAction
              onClick={async (e) => {
                e.preventDefault();
                await executarSalvar();
              }}
              disabled={salvando}
            >
              {salvando ? 'Salvando...' : 'Salvar mesmo assim'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
