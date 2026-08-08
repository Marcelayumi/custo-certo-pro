import { useState, useMemo, useEffect } from 'react';
import { Plus, Trash2, FileText, Save, Package, Info, AlertTriangle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useFichaTecnicaDetail } from '@/hooks/useFichaTecnicaDetail';
import { useFichaTecnicaSave } from '@/hooks/useFichaTecnicaSave';
import { useProductCatalog } from '@/hooks/useProductCatalog';
import { useInsumos, isEmbalagemInsumo, nomeFormularioInsumo } from '@/hooks/useInsumos';
import { custoUnitarioDaFicha, fichaDetailParaFormulario, type FichaFormComposicao } from '@/lib/api/fichaTecnicaMappers';
import {
  hintEquivalenciaEmbalagem,
  labelUnidadeEntrada,
  normalizarUnidadeEntradaInsumo,
  opcoesUnidadeEntradaInsumo,
  quantidadeComposicaoParaBase,
  type UnidadeEntradaComposicao,
  unidadeRendimentoParaBase,
} from '@/lib/fichas/quantidadeComposicao';
import { diagnosticarCustoEmbalagemNaFicha } from '@/lib/fichas/diagnosticoCustoEmbalagem';
import { listarRecomendacoesUnidadeFicha } from '@/lib/fichas/recomendacoesUnidadeFicha';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { EmptyState } from '@/components/ui/EmptyState';
import {
  formatarMoeda,
  formatarCustoUnitario,
  formatarNomeExibicao,
  getUnidadeAbreviada,
  gerarId,
  getTipoProdutoLabel,
} from '@/lib/formatters';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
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
import { temFichaTecnicaCadastrada } from '@/lib/dashboard/onboardingDashboard';
import { solicitarCadastroProduto } from '@/lib/navigation/produtosCadastro';
import { ordenarAlfabeticamentePorNome } from '@/lib/ui/ordenacao';

const LABEL_BASE_PRODUCAO = 'Base para Produção';
const LABEL_BASES_PRODUCAO = 'Bases para Produção';

type AvisoSalvarFicha = { titulo: string; impacto: string };

const badgeSemantico = {
  positive: 'bg-positive-surface text-positive-surface-foreground border-positive-surface-foreground/30',
  attention: 'bg-attention-surface text-attention-surface-foreground border-attention-surface-foreground/30',
  neutral: 'bg-neutral-surface text-neutral-surface-foreground border-neutral-surface-foreground/30',
  critical: 'bg-critical-surface text-critical-surface-foreground border-critical-surface-foreground/30',
} as const;

const classeBotaoAcaoMontagem =
  'w-full sm:w-auto h-9 bg-background text-foreground border-border font-normal hover:bg-muted/40';

function contarLabel(qtd: number, singular: string, plural: string): string {
  return qtd === 1 ? `1 ${singular}` : `${qtd} ${plural}`;
}

interface EmbalagemSelecionada {
  tempId: string;
  ingrediente_id: string;
  quantidade: number;
}

function unidadePreparoLabel(unidade?: string | null): string {
  if (!unidade) return 'g';
  const map: Record<string, string> = { g: 'g', ml: 'ml', unidade: 'un' };
  return map[unidade] ?? getUnidadeAbreviada(unidade);
}

function BadgeSubtotal({
  valor,
  custoPendente = false,
}: {
  valor: number;
  custoPendente?: boolean;
}) {
  return (
    <div className="shrink-0 text-right min-w-[4rem]">
      <p className="text-[10px] text-muted-foreground/70 leading-none mb-0.5">Subtotal</p>
      <span
        className={`inline-flex px-1.5 py-0.5 rounded text-[11px] font-medium border ${
          custoPendente ? badgeSemantico.attention : badgeSemantico.neutral
        }`}
      >
        {custoPendente ? 'A revisar' : formatarMoeda(valor)}
      </span>
    </div>
  );
}

export type EditorFichaTecnicaDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  produtoId: string;
  onSalvo?: (produtoId: string) => void;
  /** When true, supports creating ficha without pre-selected product (for FichaTecnica page "Nova ficha" flow) */
  permitirSemProduto?: boolean;
  onCelebrarPrimeiraFicha?: (produtoId: string) => void;
  /**
   * Notifica o Assistente da página quando há incompatibilidade dimensional
   * (atenção/recomendação — não bloqueia salvar).
   */
  onUnidadeIncompativelChange?: (produtoId: string, temIncompatibilidade: boolean) => void;
};

export function EditorFichaTecnicaDialog({
  open,
  onOpenChange,
  produtoId,
  onSalvo,
  permitirSemProduto = false,
  onCelebrarPrimeiraFicha,
  onUnidadeIncompativelChange,
}: EditorFichaTecnicaDialogProps) {
  const { salvarAsync, salvando } = useFichaTecnicaSave();
  const { produtos, fichasResumo } = useProductCatalog('ficha-tecnica');
  const { insumos } = useInsumos();
  const navigate = useNavigate();

  const [produtoSelecionadoId, setProdutoSelecionadoId] = useState('');
  const [composicao, setComposicao] = useState<FichaFormComposicao[]>([]);
  const [embalagensSelecionadas, setEmbalagensSelecionadas] = useState<EmbalagemSelecionada[]>([]);
  const [alterado, setAlterado] = useState(false);
  const [tituloTemporario, setTituloTemporario] = useState('');
  const [tempoProducaoMin, setTempoProducaoMin] = useState<number>(0);
  const [feedbackReceita, setFeedbackReceita] = useState<string | null>(null);
  const [dialogAvisosAberto, setDialogAvisosAberto] = useState(false);
  const [avisosSalvar, setAvisosSalvar] = useState<AvisoSalvarFicha[]>([]);
  const [modalSemBaseProducaoAberto, setModalSemBaseProducaoAberto] = useState(false);

  useEffect(() => {
    if (!feedbackReceita) return;
    const timer = setTimeout(() => setFeedbackReceita(null), 3000);
    return () => clearTimeout(timer);
  }, [feedbackReceita]);

  useEffect(() => {
    if (!open) return;
    setProdutoSelecionadoId(produtoId);
    if (!produtoId && permitirSemProduto) {
      setComposicao([]);
      setEmbalagensSelecionadas([]);
      setAlterado(false);
      setTituloTemporario('');
      setTempoProducaoMin(0);
    }
  }, [open, produtoId, permitirSemProduto]);

  const mostrarFeedback = (mensagem: string) => setFeedbackReceita(mensagem);

  const produtoSelecionado = useMemo(
    () => produtos.find((p) => p.id === produtoSelecionadoId),
    [produtos, produtoSelecionadoId],
  );

  const fichaDetailQuery = useFichaTecnicaDetail(produtoSelecionadoId, !!produtoSelecionadoId && open);

  const ingredientesPuros = useMemo(
    () => ordenarAlfabeticamentePorNome(insumos.filter((i) => !isEmbalagemInsumo(i))),
    [insumos],
  );

  const embalagensDisponiveis = useMemo(
    () => ordenarAlfabeticamentePorNome(insumos.filter((i) => isEmbalagemInsumo(i))),
    [insumos],
  );

  const recomendacoesUnidade = useMemo(
    () =>
      listarRecomendacoesUnidadeFicha(
        embalagensSelecionadas
          .filter((e) => e.ingrediente_id)
          .map((e) => {
            const ing = insumos.find((i) => i.id === e.ingrediente_id);
            return {
              id: e.ingrediente_id,
              nome: ing ? formatarNomeExibicao(nomeFormularioInsumo(ing.nome)) : 'Embalagem',
              unidadeBaseCatalogo: ing?.unidade_base,
              unidadeUsoFicha: 'unidade',
            };
          }),
      ),
    [embalagensSelecionadas, insumos],
  );

  useEffect(() => {
    if (!open || !produtoSelecionadoId || !onUnidadeIncompativelChange) return;
    onUnidadeIncompativelChange(produtoSelecionadoId, recomendacoesUnidade.length > 0);
  }, [
    open,
    produtoSelecionadoId,
    recomendacoesUnidade.length,
    onUnidadeIncompativelChange,
  ]);

  const preparosDisponiveis = useMemo(() => {
    return ordenarAlfabeticamentePorNome(
      produtos
        .filter((p) => p.tipo === 'preparo' && p.id !== produtoSelecionadoId)
        .filter((p) => fichasResumo.some((f) => f.produto_id === p.id))
        .map((p) => {
          const ficha = fichasResumo.find((f) => f.produto_id === p.id);
          return {
            ...p,
            custoUnitario: custoUnitarioDaFicha(ficha, p.rendimento || 1),
          };
        }),
    );
  }, [produtos, fichasResumo, produtoSelecionadoId]);

  const produtosElegiveisFicha = useMemo(
    () => ordenarAlfabeticamentePorNome(produtos.filter((p) => p.tipo !== 'revenda')),
    [produtos],
  );

  useEffect(() => {
    if (!open || !produtoSelecionadoId) return;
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
  }, [
    open,
    produtoSelecionadoId,
    fichaDetailQuery.data,
    fichaDetailQuery.isFetching,
    fichaDetailQuery.isError,
    produtoSelecionado,
  ]);

  const composicaoComCusto = useMemo(() => {
    return composicao.map((item) => {
      if (item.tipo === 'preparo') {
        const preparo =
          preparosDisponiveis.find((p) => p.id === item.referencia_id) ??
          produtos.find((p) => p.id === item.referencia_id);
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
      const ingrediente =
        ingredientesPuros.find((i) => i.id === item.referencia_id) ||
        insumos.find((i) => i.id === item.referencia_id);
      const unidadeEntrada = ingrediente
        ? normalizarUnidadeEntradaInsumo(
            item.unidade_entrada,
            ingrediente.unidade_base,
            Number(ingrediente.quantidade_embalagem),
          )
        : undefined;
      const quantidadeBase =
        ingrediente && unidadeEntrada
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

  const custoEmbalagem = useMemo(() => {
    return embalagensSelecionadas.reduce((acc, emb) => {
      const ing = insumos.find((i) => i.id === emb.ingrediente_id);
      if (!ing) return acc;
      const qtd = Number(emb.quantidade);
      if (!(qtd > 0)) return acc;
      return acc + Number(ing.custo_unitario) * qtd;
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

  const adicionarIngrediente = () => {
    if (ingredientesPuros.length === 0) return;
    setComposicao((prev) => [
      ...prev,
      {
        tempId: gerarId(),
        tipo: 'ingrediente',
        referencia_id: '',
        quantidade: 0,
      },
    ]);
    setAlterado(true);
    mostrarFeedback('Ingrediente adicionado.');
  };

  const adicionarPreparo = () => {
    setComposicao((prev) => [
      ...prev,
      {
        tempId: gerarId(),
        tipo: 'preparo',
        referencia_id: '',
        quantidade: 0,
      },
    ]);
    setAlterado(true);
    mostrarFeedback(`${LABEL_BASE_PRODUCAO} adicionado.`);
  };

  const handleUtilizarBaseProducao = () => {
    if (preparosDisponiveis.length === 0) {
      setModalSemBaseProducaoAberto(true);
      return;
    }
    adicionarPreparo();
  };

  const irParaCadastroBaseProducao = () => {
    setModalSemBaseProducaoAberto(false);
    solicitarCadastroProduto({ tipoCadastro: 'preparo' });
    navigate('/produtos');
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
            const ing =
              ingredientesPuros.find((i) => i.id === novoRef) || insumos.find((i) => i.id === novoRef);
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
    setEmbalagensSelecionadas((prev) => [
      ...prev,
      {
        tempId: gerarId(),
        ingrediente_id: '',
        quantidade: 1,
      },
    ]);
    setAlterado(true);
    mostrarFeedback('Embalagem adicionada.');
  };

  const removerEmbalagem = (tempId: string) => {
    setEmbalagensSelecionadas((prev) => prev.filter((e) => e.tempId !== tempId));
    setAlterado(true);
    mostrarFeedback('Embalagem removida. Custo atualizado automaticamente.');
  };

  const atualizarEmbalagem = (tempId: string, ingrediente_id: string) => {
    setEmbalagensSelecionadas((prev) =>
      prev.map((e) => (e.tempId === tempId ? { ...e, ingrediente_id } : e)),
    );
    setAlterado(true);
    mostrarFeedback('Custo atualizado automaticamente.');
  };

  const atualizarQuantidadeEmbalagem = (tempId: string, quantidade: number) => {
    setEmbalagensSelecionadas((prev) =>
      prev.map((e) => (e.tempId === tempId ? { ...e, quantidade } : e)),
    );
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
        impacto: 'Sem essa informação o custo por unidade da base para produção poderá ficar impreciso.',
      });
    }

    return avisos;
  };

  const resetarEstado = () => {
    setProdutoSelecionadoId('');
    setComposicao([]);
    setEmbalagensSelecionadas([]);
    setAlterado(false);
    setTituloTemporario('');
    setTempoProducaoMin(0);
    setFeedbackReceita(null);
    setDialogAvisosAberto(false);
    setAvisosSalvar([]);
  };

  const fecharDialog = () => {
    resetarEstado();
    onOpenChange(false);
  };

  const executarSalvar = async () => {
    if (!produtoSelecionadoId || !produtoSelecionado) return;

    const composicaoValidaSave = composicao.filter((item) => item.referencia_id && item.quantidade > 0);
    const embalagensValidasSave = embalagensSelecionadas.filter(
      (e) => e.ingrediente_id && Number(e.quantidade) > 0,
    );

    if (composicaoValidaSave.length === 0 && embalagensValidasSave.length === 0) return;

    const tempoMinutos = Math.max(0, Math.floor(Number(tempoProducaoMin) || 0));
    const eraPrimeiraFicha = !temFichaTecnicaCadastrada(fichasResumo);
    const produtoIdSalvo = produtoSelecionadoId;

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
      onSalvo?.(produtoIdSalvo);
      if (eraPrimeiraFicha) {
        onCelebrarPrimeiraFicha?.(produtoIdSalvo);
      }
      resetarEstado();
      onOpenChange(false);
    } catch {
      // Mantém o diálogo aberto para correção
    }
  };

  const handleSalvar = async () => {
    if (!produtoSelecionadoId || !produtoSelecionado) return;

    const composicaoValidaSave = composicao.filter((item) => item.referencia_id && item.quantidade > 0);
    const embalagensValidasSave = embalagensSelecionadas.filter(
      (e) => e.ingrediente_id && Number(e.quantidade) > 0,
    );

    if (composicaoValidaSave.length === 0 && embalagensValidasSave.length === 0) return;

    const avisos = coletarAvisosSalvar();
    if (avisos.length > 0) {
      setAvisosSalvar(avisos);
      setDialogAvisosAberto(true);
      return;
    }

    await executarSalvar();
  };

  const loadingFichaDetalhe = !!produtoSelecionadoId && fichaDetailQuery.isFetching;
  const mostrarSeletorProduto = permitirSemProduto && !produtoSelecionado;

  return (
    <>
      <Dialog open={open} onOpenChange={(nextOpen) => { if (!nextOpen) fecharDialog(); }}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-2 shrink-0">
            <DialogTitle>Monte sua ficha técnica</DialogTitle>
            <DialogDescription>
              {produtoSelecionado
                ? formatarNomeExibicao(produtoSelecionado.nome)
                : tituloTemporario || 'Selecione um produto para vincular e salvar'}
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
                {mostrarSeletorProduto && (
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
                        <Badge variant="outline" className={`text-xs ${badgeSemantico.neutral}`}>
                          {LABEL_BASE_PRODUCAO}
                        </Badge>
                        <span className="text-muted-foreground">Esta base para produção rende</span>
                        <span className="font-semibold text-neutral-surface-foreground">
                          {rendimento} {unidadePreparoLabel(produtoSelecionado.unidade_rendimento)}
                        </span>
                        <span className="text-muted-foreground">(configure em Produtos)</span>
                      </div>
                    </CardContent>
                  </Card>
                )}

                <Card className="border-neutral-surface-foreground/20">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Ingredientes e {LABEL_BASES_PRODUCAO}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className={`flex items-start gap-2 p-3 rounded-lg border text-xs ${badgeSemantico.neutral}`}>
                      <Info size={14} className="mt-0.5 shrink-0" />
                      <span>
                        Use uma {LABEL_BASE_PRODUCAO.toLowerCase()} quando a receita utilizar uma massa, recheio, molho,
                        creme ou outra preparação que você já cadastrou anteriormente. Assim você evita montar a mesma
                        receita novamente e mantém os custos sempre atualizados.
                        {' '}Para ingredientes com embalagem cadastrada, você pode informar a quantidade em gramas/ml/unidades
                        ou diretamente em embalagens — o sistema converte automaticamente.
                      </span>
                    </div>
                    {ingredientesPuros.length === 0 && preparosDisponiveis.length === 0 ? (
                      <EmptyState
                        icon={FileText}
                        titulo="Nada para adicionar ainda"
                        descricao={`Cadastre ingredientes ou crie ${LABEL_BASES_PRODUCAO.toLowerCase()} em Produtos para montar esta ficha técnica.`}
                        acao={{
                          label: 'Ir para Produtos',
                          onClick: () => navigate('/produtos'),
                        }}
                      />
                    ) : composicao.length === 0 ? (
                      <div className="text-center py-6 space-y-4">
                        <FileText className="mx-auto h-10 w-10 text-muted-foreground/50" />
                        <div>
                          <p className="font-medium">Ficha técnica vazia</p>
                          <p className="text-sm text-muted-foreground mt-1">
                            Adicione os itens que você usa nesta produção.
                          </p>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2 justify-center">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={adicionarIngrediente}
                            disabled={ingredientesPuros.length === 0}
                            className={classeBotaoAcaoMontagem}
                          >
                            <Plus size={14} className="mr-2 opacity-60" />
                            Adicionar ingrediente
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handleUtilizarBaseProducao}
                            className={classeBotaoAcaoMontagem}
                          >
                            <Plus size={14} className="mr-2 opacity-60" />
                            Utilizar {LABEL_BASE_PRODUCAO}
                          </Button>
                        </div>
                      </div>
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
                                  <Badge
                                    variant="outline"
                                    className={`text-[10px] h-5 max-w-full truncate ${badgeSemantico.neutral}`}
                                  >
                                    {LABEL_BASE_PRODUCAO}
                                  </Badge>
                                )}
                                <SearchableSelect
                                  value={item.referencia_id}
                                  onValueChange={(valor) => atualizarComposicao(item.tempId, 'referencia_id', valor)}
                                  placeholder={
                                    item.tipo === 'preparo'
                                      ? `Buscar ${LABEL_BASE_PRODUCAO.toLowerCase()}...`
                                      : 'Buscar ingrediente...'
                                  }
                                  emptyMessage={
                                    item.tipo === 'preparo'
                                      ? `Nenhum ${LABEL_BASE_PRODUCAO.toLowerCase()} encontrado.`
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
                                    onChange={(e) =>
                                      atualizarComposicao(item.tempId, 'quantidade', Number(e.target.value))
                                    }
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
                                {item.tipo === 'ingrediente' &&
                                  item.ingrediente &&
                                  item.unidadeEntrada === 'embalagem' &&
                                  item.quantidade > 0 && (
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
                        <div className="border-t border-dashed border-neutral-surface-foreground/20 pt-4 flex flex-col sm:flex-row gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={adicionarIngrediente}
                            disabled={ingredientesPuros.length === 0}
                            className={classeBotaoAcaoMontagem}
                          >
                            <Plus size={14} className="mr-2 opacity-60" />
                            Adicionar ingrediente
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handleUtilizarBaseProducao}
                            className={classeBotaoAcaoMontagem}
                          >
                            <Plus size={14} className="mr-2 opacity-60" />
                            Utilizar {LABEL_BASE_PRODUCAO}
                          </Button>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card className="border-neutral-surface-foreground/20">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Embalagens</CardTitle>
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
                    ) : (
                      <>
                        {embalagensSelecionadas.length === 0 ? (
                          <p className="text-center py-4 text-sm text-muted-foreground">
                            Nenhuma embalagem adicionada.
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {embalagensSelecionadas.map((emb) => {
                              const ing = insumos.find((i) => i.id === emb.ingrediente_id);
                              const qtd = Number(emb.quantidade) || 0;
                              const diag = diagnosticarCustoEmbalagemNaFicha({
                                quantidadeNaFicha: qtd,
                                custoUnitarioCatalogo: ing ? Number(ing.custo_unitario) : 0,
                                nomeItem: ing ? nomeFormularioInsumo(ing.nome) : 'Embalagem',
                                unidadeBaseCatalogo: ing?.unidade_base,
                                unidadeUsoFicha: 'unidade',
                              });
                              const custoLinha = diag.subtotal;
                              const embInvalida = !emb.ingrediente_id;
                              const precisaRevisaoUnidade = diag.incompatibilidadeDimensional;
                              return (
                                <div
                                  key={emb.tempId}
                                  className={`space-y-1 p-2 rounded-lg ${
                                    embInvalida
                                      ? 'bg-critical-surface/30 border border-critical-surface-foreground/30'
                                      : precisaRevisaoUnidade
                                        ? 'bg-attention-surface/30 border border-attention-surface-foreground/30'
                                        : diag.inconsistente
                                          ? 'bg-attention-surface/20 border border-attention-surface-foreground/25'
                                          : 'bg-neutral-surface/40 border border-neutral-surface-foreground/15'
                                  }`}
                                >
                                  <div className="flex items-center gap-2">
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
                                  <div className="flex items-center gap-1 shrink-0">
                                    <Input
                                      type="number"
                                      placeholder="Qtd"
                                      value={emb.quantidade || ''}
                                      onChange={(e) =>
                                        atualizarQuantidadeEmbalagem(emb.tempId, Number(e.target.value))
                                      }
                                      className="bg-background w-20"
                                      min={0}
                                      step="any"
                                      aria-label="Quantidade da embalagem"
                                    />
                                    <span className="text-xs font-medium text-muted-foreground">un</span>
                                  </div>
                                  <BadgeSubtotal
                                    valor={custoLinha}
                                    custoPendente={diag.custoPendente}
                                  />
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
                                  {diag.inconsistente && diag.motivo ? (
                                    <p
                                      className={`text-[11px] flex items-start gap-1 pl-0.5 ${
                                        diag.incompatibilidadeDimensional
                                          ? 'text-attention-surface-foreground'
                                          : 'text-critical-surface-foreground'
                                      }`}
                                    >
                                      <AlertTriangle size={12} className="mt-0.5 shrink-0" />
                                      {diag.motivo}
                                    </p>
                                  ) : null}
                                </div>
                              );
                            })}
                          </div>
                        )}
                        <div className="border-t border-dashed border-neutral-surface-foreground/20 pt-4">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={adicionarEmbalagem}
                            className={classeBotaoAcaoMontagem}
                          >
                            <Plus size={14} className="mr-2 opacity-60" />
                            Adicionar embalagem
                          </Button>
                        </div>
                      </>
                    )}
                  </CardContent>
                </Card>

                <Card className="border-primary/20 border-l-4 border-l-primary bg-primary/5">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base font-semibold">Tempo de produção</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    <p className="text-xs text-muted-foreground">
                      ⏱ O tempo de produção será utilizado para calcular o custo da mão de obra e apoiar futuras análises de produtividade.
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

                <Card className="border-neutral-surface-foreground/25 shadow-sm">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Resumo da ficha técnica</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex justify-between items-start gap-4">
                      <div>
                        <p className="text-sm text-muted-foreground">Ingredientes e bases para produção</p>
                        <p className="text-xs text-muted-foreground/80">
                          {contarLabel(composicaoValida.length, 'item', 'itens')}
                        </p>
                      </div>
                      <span className="font-semibold text-neutral-surface-foreground">
                        {formatarMoeda(custoTotalComposicao)}
                      </span>
                    </div>

                    <div className="flex justify-between items-start gap-4">
                      <div>
                        <p className="text-sm text-muted-foreground">Embalagens</p>
                        <p className="text-xs text-muted-foreground/80">
                          {contarLabel(embalagensValidas.length, 'item', 'itens')}
                        </p>
                      </div>
                      <span className="font-semibold text-neutral-surface-foreground">
                        {formatarMoeda(custoEmbalagem)}
                      </span>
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
                      <p
                        className={`text-3xl font-bold ${
                          custoCalculadoValido ? 'text-foreground' : 'text-muted-foreground'
                        }`}
                      >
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

      <Dialog open={modalSemBaseProducaoAberto} onOpenChange={setModalSemBaseProducaoAberto}>
        <DialogContent className="sm:max-w-md bg-card">
          <DialogHeader>
            <DialogTitle>Nenhuma {LABEL_BASE_PRODUCAO.toLowerCase()} cadastrada</DialogTitle>
            <DialogDescription className="text-left pt-1 space-y-3">
              <p>
                Você ainda não possui nenhuma {LABEL_BASE_PRODUCAO.toLowerCase()} cadastrada.
              </p>
              <p>
                As {LABEL_BASES_PRODUCAO.toLowerCase()} são ideais para massas, recheios, molhos, cremes e outras
                preparações utilizadas em diferentes receitas.
              </p>
              <p className="font-medium text-foreground">Deseja cadastrar uma agora?</p>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <Button variant="outline" onClick={() => setModalSemBaseProducaoAberto(false)}>
              Cancelar
            </Button>
            <Button onClick={irParaCadastroBaseProducao}>
              Cadastrar {LABEL_BASE_PRODUCAO}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
