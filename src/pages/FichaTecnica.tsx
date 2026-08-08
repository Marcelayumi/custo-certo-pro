import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { Plus, FileText, Package, Search, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { SecaoCategoriaFicha } from '@/components/ui/SecaoCategoriaFicha';
import { EditorFichaTecnicaDialog } from '@/components/ficha-tecnica/EditorFichaTecnicaDialog';
import { AssistenteInteligenteProdutos } from '@/components/produtos/AssistenteInteligenteProdutos';
import { useProductCatalog } from '@/hooks/useProductCatalog';
import { useFichaTecnicaDelete } from '@/hooks/useFichaTecnicaDelete';
import type { FichaLegado } from '@/hooks/useTechnicalSheets';
import { custoUnitarioDaFicha } from '@/lib/api/fichaTecnicaMappers';
import type { ProdutoListItem } from '@/lib/api/productMappers';
import {
  calcularContagensAssistenteFicha,
  construirAssistenteFichaTecnica,
  type PendenciaAssistenteFichaId,
} from '@/lib/fichas/assistenteFichaTecnica';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageLoadingSkeleton } from '@/components/ui/PageLoadingSkeleton';
import { formatarMoeda, formatarCustoUnitario, formatarNomeExibicao, getTipoProdutoLabel } from '@/lib/formatters';
import { useNavigate } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Checkbox } from '@/components/ui/checkbox';
import { useBulkSelection } from '@/hooks/useBulkSelection';
import { BulkDeleteConfirmDialog, BulkDeleteResultDialog } from '@/components/bulkDelete/BulkDeleteDialogs';
import { BulkSelectionToolbar } from '@/components/bulkDelete/BulkSelectionToolbar';
import { bulkDeleteFichasTecnicas } from '@/lib/bulkDelete/api';
import { isBulkDeleteEnabled } from '@/lib/bulkDelete/flag';
import { mensagemFeedbackBulkDelete } from '@/lib/bulkDelete/particionarExclusao';
import type { BulkDeleteItemResult } from '@/lib/bulkDelete/tipos';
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
import { GuidedStepBanner } from '@/components/onboarding/GuidedStepBanner';
import { useGuidedCelebration } from '@/hooks/useGuidedCelebration';
import { ordenarAlfabeticamentePorNome } from '@/lib/ui/ordenacao';
import { useGuiaNavegacaoContextual } from '@/hooks/useGuiaNavegacaoContextual';
import { PopoverOrientacaoGuia } from '@/components/navigation/PopoverOrientacaoGuia';
import { solicitarNavegacaoContextual } from '@/lib/navigation/navegacaoContextual';
import { cn } from '@/lib/utils';

const LABEL_BASE_PRODUCAO = 'Base para Produção';

const badgeSemantico = {
  positive: 'bg-positive-surface text-positive-surface-foreground border-positive-surface-foreground/30',
  attention: 'bg-attention-surface text-attention-surface-foreground border-attention-surface-foreground/30',
  neutral: 'bg-neutral-surface text-neutral-surface-foreground border-neutral-surface-foreground/30',
  critical: 'bg-critical-surface text-critical-surface-foreground border-critical-surface-foreground/30',
} as const;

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

export default function FichaTecnica() {
  const { celebration, showCelebration, irParaProximo } = useGuidedCelebration();
  const {
    produtos,
    fichas,
    fichasResumo,
    isLoading: loadingProdutos,
    removerAsync,
    removendo,
    refetch,
    refetchFichas,
  } = useProductCatalog('ficha-tecnica');
  const { removerFichaAsync, removendoFicha } = useFichaTecnicaDelete();
  const navigate = useNavigate();

  const [dialogAberto, setDialogAberto] = useState(false);
  const [produtoIdDialog, setProdutoIdDialog] = useState('');
  const [permitirSemProduto, setPermitirSemProduto] = useState(false);
  const [produtoExcluir, setProdutoExcluir] = useState<ProdutoPainelFicha | null>(null);
  const [busca, setBusca] = useState('');
  const buscaAtiva = busca.trim().length > 0;
  const [filtroFicha, setFiltroFicha] = useState<FiltroFicha>('todos');
  const [filtroAssistente, setFiltroAssistente] = useState<PendenciaAssistenteFichaId | null>(
    null,
  );
  /** Produtos com incompatibilidade dimensional detectada no editor (atenção). */
  const [idsUnidadeIncompativel, setIdsUnidadeIncompativel] = useState<Set<string>>(
    () => new Set(),
  );
  const bulkEnabled = isBulkDeleteEnabled();
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);
  const [bulkExcluindo, setBulkExcluindo] = useState(false);
  const [bulkResultado, setBulkResultado] = useState<{
    excluidos: number;
    falhas: BulkDeleteItemResult[];
  } | null>(null);
  const listaSemFichaRef = useRef<HTMLDivElement>(null);

  const guiaSemFicha = useGuiaNavegacaoContextual({
    destino: 'fichas-tecnicas',
    focosAceitos: ['sem-ficha'],
    aceitarFocoSemPayload: true,
    onAtivar: () => {
      setFiltroAssistente(null);
      setFiltroFicha('sem-ficha');
    },
  });

  useEffect(() => {
    if (guiaSemFicha.tick === 0 || loadingProdutos) return;
    const timer = window.setTimeout(() => {
      listaSemFichaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [guiaSemFicha.tick, loadingProdutos]);

  const produtosElegiveisFicha = useMemo(
    () => ordenarAlfabeticamentePorNome(produtos.filter((p) => p.tipo !== 'revenda')),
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

  const produtosAssistente = useMemo(
    () =>
      produtosPainel.map((produto) => {
        const resumo = fichasResumo.find((f) => f.produto_id === produto.id);
        return {
          id: produto.id,
          tipo: produto.tipo,
          temFicha: produto.temFicha,
          categoria: produto.categoria,
          possuiEmbalagem: resumo?.possuiEmbalagem,
          rendimento: produto.rendimento,
          unidade_rendimento: produto.unidade_rendimento,
          temUnidadeIncompativel: idsUnidadeIncompativel.has(produto.id),
        };
      }),
    [produtosPainel, fichasResumo, idsUnidadeIncompativel],
  );

  const contagensAssistente = useMemo(
    () => calcularContagensAssistenteFicha({ produtos: produtosAssistente }),
    [produtosAssistente],
  );

  const assistenteFicha = useMemo(
    () => construirAssistenteFichaTecnica({ produtos: produtosAssistente }),
    [produtosAssistente],
  );

  const { fichasDoces, fichasSalgadas, fichasPreparo, fichasOutros } = useMemo(() => {
    const termo = busca.toLowerCase().trim();
    const porBusca = termo
      ? produtosPainel.filter((p) => p.nome.toLowerCase().includes(termo))
      : produtosPainel;
    const filtrados = porBusca.filter((produto) => {
      if (filtroAssistente === 'sem-ficha') return !produto.temFicha;
      if (filtroAssistente === 'sem-embalagem') {
        const possuiEmbalagem = fichasResumo.find((f) => f.produto_id === produto.id)
          ?.possuiEmbalagem;
        return produto.temFicha && possuiEmbalagem === false;
      }
      if (filtroAssistente === 'sem-rendimento') {
        return contagensAssistente.idsSemRendimento.includes(produto.id);
      }
      if (filtroAssistente === 'bases-nao-utilizadas') {
        return contagensAssistente.idsBasesNaoUtilizadas.includes(produto.id);
      }
      if (filtroAssistente === 'revisar-unidade') {
        return contagensAssistente.idsRevisarUnidade.includes(produto.id);
      }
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
  }, [
    produtosPainel,
    busca,
    filtroFicha,
    filtroAssistente,
    fichasResumo,
    contagensAssistente.idsSemRendimento,
    contagensAssistente.idsBasesNaoUtilizadas,
    contagensAssistente.idsRevisarUnidade,
  ]);

  /** Apenas produtos com ficha no filtro/busca atuais (exclusão em massa remove a ficha, não o produto). */
  const idsElegiveisBulk = useMemo(
    () =>
      [...fichasDoces, ...fichasSalgadas, ...fichasPreparo, ...fichasOutros]
        .filter((p) => p.temFicha)
        .map((p) => p.id),
    [fichasDoces, fichasSalgadas, fichasPreparo, fichasOutros],
  );
  const [idsVisiveisPorSecao, setIdsVisiveisPorSecao] = useState<Record<string, string[]>>({});
  const idsVisiveisBulk = useMemo(
    () => Object.values(idsVisiveisPorSecao).flat().filter((id) => idsElegiveisBulk.includes(id)),
    [idsVisiveisPorSecao, idsElegiveisBulk],
  );
  const registrarVisiveisSecao = useCallback((secao: string, ids: string[]) => {
    setIdsVisiveisPorSecao((prev) => {
      const atual = prev[secao];
      if (atual && atual.length === ids.length && atual.every((id, i) => id === ids[i])) {
        return prev;
      }
      return { ...prev, [secao]: ids };
    });
  }, []);
  const bulk = useBulkSelection(idsElegiveisBulk, idsVisiveisBulk);

  const limparFiltroAssistente = useCallback(() => {
    setFiltroAssistente(null);
  }, []);

  const resolverPendenciaAssistente = useCallback(
    (id: string) => {
      const pendencia = id as PendenciaAssistenteFichaId;

      if (pendencia === 'sem-ficha') {
        setFiltroAssistente(null);
        setFiltroFicha('sem-ficha');
        setBusca('');
        window.requestAnimationFrame(() => {
          listaSemFichaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
        return;
      }

      if (pendencia === 'sem-embalagem') {
        setFiltroFicha('todos');
        setFiltroAssistente('sem-embalagem');
        setBusca('');
        const primeiro = contagensAssistente.idsSemEmbalagem[0];
        if (primeiro) {
          setPermitirSemProduto(false);
          setProdutoIdDialog(primeiro);
          setDialogAberto(true);
        }
        window.requestAnimationFrame(() => {
          listaSemFichaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
        return;
      }

      if (pendencia === 'outros') {
        setFiltroAssistente(null);
        navigate(
          solicitarNavegacaoContextual({
            origem: 'assistente',
            pendencia: 'outros',
            destino: 'produtos',
            produtoIds: contagensAssistente.idsOutros,
            mensagemOrientacao:
              'Organize as categorias dos produtos listados como "Outros".',
          }),
        );
        return;
      }

      if (pendencia === 'sem-rendimento') {
        setFiltroFicha('todos');
        setFiltroAssistente('sem-rendimento');
        setBusca('');
        navigate('/produtos');
        return;
      }

      if (pendencia === 'revisar-unidade') {
        setFiltroFicha('todos');
        setFiltroAssistente('revisar-unidade');
        setBusca('');
        const primeiro = contagensAssistente.idsRevisarUnidade[0];
        if (primeiro) {
          setPermitirSemProduto(false);
          setProdutoIdDialog(primeiro);
          setDialogAberto(true);
        }
        return;
      }

      if (pendencia === 'bases-nao-utilizadas') {
        setFiltroFicha('todos');
        setFiltroAssistente('bases-nao-utilizadas');
        setBusca('');
        window.requestAnimationFrame(() => {
          document.getElementById('secao-ficha-preparo')?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          });
        });
      }
    },
    [contagensAssistente.idsSemEmbalagem, contagensAssistente.idsOutros, contagensAssistente.idsRevisarUnidade, navigate],
  );

  const rotuloFiltroAssistente =
    filtroAssistente === 'sem-embalagem'
      ? 'Exibindo apenas fichas sem embalagem cadastrada.'
      : filtroAssistente === 'sem-rendimento'
        ? 'Exibindo bases sem rendimento informado. Defina o rendimento em Produtos.'
        : filtroAssistente === 'bases-nao-utilizadas'
          ? 'Exibindo bases para produção ainda não utilizadas.'
          : filtroAssistente === 'revisar-unidade'
            ? 'Exibindo fichas com unidade que merece revisão.'
            : null;

  const abrirFicha = (produtoId: string) => {
    setPermitirSemProduto(false);
    setProdutoIdDialog(produtoId);
    setDialogAberto(true);
  };

  const abrirFichaSemProduto = () => {
    setPermitirSemProduto(true);
    setProdutoIdDialog('');
    setDialogAberto(true);
  };

  const fecharDialog = () => {
    setDialogAberto(false);
    setProdutoIdDialog('');
    setPermitirSemProduto(false);
  };

  const produtoExcluirTemFicha = produtoExcluir?.temFicha ?? false;
  const excluindo = removendo || removendoFicha;

  const confirmarExclusao = async () => {
    if (!produtoExcluir) return;
    try {
      if (produtoExcluir.temFicha) {
        await removerFichaAsync(produtoExcluir.id);
      } else {
        await removerAsync(produtoExcluir.id);
      }
      setProdutoExcluir(null);
    } catch {
      /* toast no hook */
    }
  };

  const executarBulkDelete = async () => {
    if (bulk.idsSelecionados.length === 0) return;
    setBulkExcluindo(true);
    try {
      const res = await bulkDeleteFichasTecnicas({ ids: bulk.idsSelecionados });
      await Promise.all([refetch(), refetchFichas()]);
      setBulkConfirmOpen(false);
      bulk.cancelar();
      setBulkResultado({
        excluidos: res.excluidos,
        falhas: res.itens.filter((i) => !i.excluido),
      });
      toast.success(mensagemFeedbackBulkDelete(res.excluidos, res.falhas, 'ficha técnica'));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não foi possível excluir em massa.');
    } finally {
      setBulkExcluindo(false);
    }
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
        className={cn(
          'animate-fade-in cursor-pointer transition-all hover:shadow-md hover:border-primary/40',
          produto.temFicha ? '' : 'border-attention-surface-foreground/30',
          bulk.modoSelecao &&
            bulk.selecionados.has(produto.id) &&
            'ring-2 ring-primary/60 border-primary/50',
        )}
        onClick={() => {
          if (bulk.modoSelecao) {
            if (produto.temFicha) bulk.toggle(produto.id);
            return;
          }
          abrirFicha(produto.id);
        }}
      >
        <CardContent className="pt-4 pb-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2 flex-1 min-w-0">
              {bulkEnabled && bulk.modoSelecao && produto.temFicha ? (
                <div
                  className="shrink-0 pt-0.5"
                  onClick={(e) => e.stopPropagation()}
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  <Checkbox
                    checked={bulk.selecionados.has(produto.id)}
                    onCheckedChange={() => bulk.toggle(produto.id)}
                    aria-label={`Selecionar ficha de ${formatarNomeExibicao(produto.nome)}`}
                  />
                </div>
              ) : null}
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
                  {isPreparo ? LABEL_BASE_PRODUCAO : 'Produto'}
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
                  <p className="font-medium">Este produto ainda não pode ser precificado.</p>
                  <p className="mt-1 text-xs">
                    Monte a ficha técnica para calcular automaticamente o custo de produção e liberar a precificação.
                  </p>
                </div>
              )}
            </div>
            </div>

            <div className="flex gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
              {!bulk.modoSelecao ? (
                <>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => abrirFicha(produto.id)}
                aria-label={produto.temFicha ? 'Editar ficha técnica' : 'Criar ficha técnica'}
              >
                <Pencil size={16} strokeWidth={1.75} />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-destructive hover:text-destructive"
                onClick={() => setProdutoExcluir(produto)}
                aria-label={produto.temFicha ? 'Excluir ficha técnica' : 'Excluir produto'}
              >
                <Trash2 size={16} strokeWidth={1.75} />
              </Button>
                </>
              ) : null}
            </div>
          </div>

          {!bulk.modoSelecao ? (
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
          ) : null}
        </CardContent>
      </Card>
    );
  };

  if (loadingProdutos) {
    return <PageLoadingSkeleton variant="blocks" />;
  }

  if (produtosElegiveisFicha.length === 0) {
    return (
      <div className="space-y-6 animate-fade-in">
        <PageHeader titulo="Ficha Técnica" />
        <EmptyState
          icon={Package}
          titulo="Nenhum produto para ficha técnica"
          descricao="Cadastre produtos ou bases para produção para montar fichas técnicas. Produtos para revenda não precisam de ficha técnica."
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
      <PageHeader
        titulo="Ficha Técnica"
        descricao="Ensine ao sistema como você produz cada item e libere o cálculo automático de custos e a precificação."
        acao={
          bulkEnabled ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => (bulk.modoSelecao ? bulk.cancelar() : bulk.ativar())}
            >
              {bulk.modoSelecao ? 'Cancelar seleção' : 'Selecionar itens'}
            </Button>
          ) : undefined
        }
      />

      {celebration && (
        <GuidedStepBanner celebration={celebration} onContinuar={irParaProximo} />
      )}

      <AssistenteInteligenteProdutos
        resumo={assistenteFicha}
        onResolverPendencia={resolverPendenciaAssistente}
      />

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

      <div
        ref={listaSemFichaRef}
        className={cn(
          'space-y-4 rounded-xl p-1 scroll-mt-6',
          guiaSemFicha.destacar && guiaSemFicha.classeDestaque,
        )}
      >
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground" size={18} />
          <Input
            placeholder="Buscar produto ou ficha técnica..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="pl-10 bg-background"
          />
        </div>

        {rotuloFiltroAssistente ? (
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <p className="text-muted-foreground">{rotuloFiltroAssistente}</p>
            <Button type="button" variant="ghost" size="sm" onClick={limparFiltroAssistente}>
              Limpar filtro
            </Button>
          </div>
        ) : null}

        <Tabs
          value={filtroAssistente ? 'todos' : filtroFicha}
          onValueChange={(value) => {
            setFiltroAssistente(null);
            setFiltroFicha(value as FiltroFicha);
            bulk.cancelar();
          }}
        >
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

        {bulkEnabled && bulk.modoSelecao ? (
          <BulkSelectionToolbar
            quantidade={bulk.quantidade}
            totalVisiveis={bulk.totalVisiveis}
            rotuloItens="fichas técnicas"
            excluindo={bulkExcluindo}
            onSelecionarTodosVisiveis={bulk.selecionarTodosVisiveis}
            onLimparSelecao={bulk.desmarcarTodos}
            onExcluir={() => setBulkConfirmOpen(true)}
            onCancelar={bulk.cancelar}
          />
        ) : null}

        <PopoverOrientacaoGuia
          aberto={guiaSemFicha.popoverAberto}
          onFechar={() => guiaSemFicha.setPopoverAberto(false)}
          mensagem={
            guiaSemFicha.contexto?.mensagemOrientacao ??
            'Os produtos sem ficha técnica estão listados aqui.'
          }
          detalhe="Complete a ficha para liberar o cálculo automático dos custos e a precificação."
        />

        {fichasDoces.length > 0 ||
        fichasSalgadas.length > 0 ||
        fichasPreparo.length > 0 ||
        fichasOutros.length > 0 ? (
          <div className="space-y-10 pt-2">
            {fichasDoces.length > 0 && (
              <SecaoCategoriaFicha
                categoria="doce"
                quantidade={fichasDoces.length}
                itens={fichasDoces}
                buscaAtiva={buscaAtiva}
                renderItem={renderFichaCard}
                getItemKey={(produto) => produto.id}
                getItemId={(produto) => produto.id}
                onItensVisiveisChange={(ids) => registrarVisiveisSecao('doce', ids)}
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
                getItemId={(produto) => produto.id}
                onItensVisiveisChange={(ids) => registrarVisiveisSecao('salgado', ids)}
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
                getItemId={(produto) => produto.id}
                onItensVisiveisChange={(ids) => registrarVisiveisSecao('preparo', ids)}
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
                getItemId={(produto) => produto.id}
                onItensVisiveisChange={(ids) => registrarVisiveisSecao('outros', ids)}
              />
            )}
          </div>
        ) : (
          <EmptyState
            variant="inline"
            icon={Search}
            titulo="Nenhum produto encontrado"
            descricao="Nenhum produto encontrado para os filtros atuais. Tente outro termo ou limpe a busca."
          />
        )}
      </div>

      <EditorFichaTecnicaDialog
        open={dialogAberto}
        onOpenChange={(open) => { if (!open) fecharDialog(); }}
        produtoId={produtoIdDialog}
        permitirSemProduto={permitirSemProduto}
        onCelebrarPrimeiraFicha={(produtoIdSalvo) => {
          showCelebration('primeira_ficha', { produtoId: produtoIdSalvo });
        }}
        onUnidadeIncompativelChange={(produtoId, temIncompatibilidade) => {
          setIdsUnidadeIncompativel((prev) => {
            const next = new Set(prev);
            if (temIncompatibilidade) next.add(produtoId);
            else next.delete(produtoId);
            if (next.size === prev.size && temIncompatibilidade === prev.has(produtoId)) {
              return prev;
            }
            return next;
          });
        }}
      />

      <AlertDialog open={!!produtoExcluir} onOpenChange={() => setProdutoExcluir(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {produtoExcluirTemFicha ? 'Excluir ficha técnica?' : 'Excluir produto?'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {produtoExcluirTemFicha ? (
                <>
                  Tem certeza que deseja excluir a ficha técnica de &quot;
                  {produtoExcluir ? formatarNomeExibicao(produtoExcluir.nome) : ''}&quot;?
                  Esta ação não pode ser desfeita.
                </>
              ) : (
                <>
                  Tem certeza que deseja excluir &quot;
                  {produtoExcluir ? formatarNomeExibicao(produtoExcluir.nome) : ''}&quot;?
                  Esta ação não pode ser desfeita.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmarExclusao}
              disabled={excluindo}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {excluindo ? 'Excluindo...' : 'Excluir'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {bulkEnabled ? (
        <>
          <BulkDeleteConfirmDialog
            aberto={bulkConfirmOpen}
            onAbertoChange={setBulkConfirmOpen}
            titulo={`Excluir ${bulk.quantidade} ${
              bulk.quantidade === 1 ? 'ficha técnica' : 'fichas técnicas'
            }?`}
            descricao={
              <>
                <p>
                  Você selecionou {bulk.quantidade} ficha
                  {bulk.quantidade === 1 ? '' : 's'} técnica
                  {bulk.quantidade === 1 ? '' : 's'}. Esta ação não poderá ser desfeita.
                </p>
                <p>Os produtos NÃO serão excluídos — apenas as fichas técnicas.</p>
              </>
            }
            rotuloConfirmar={`Excluir ${bulk.quantidade} ${
              bulk.quantidade === 1 ? 'ficha técnica' : 'fichas técnicas'
            }`}
            excluindo={bulkExcluindo}
            onConfirmar={() => void executarBulkDelete()}
          />
          <BulkDeleteResultDialog
            aberto={!!bulkResultado}
            onFechar={() => setBulkResultado(null)}
            excluidos={bulkResultado?.excluidos ?? 0}
            falhas={bulkResultado?.falhas ?? []}
          />
        </>
      ) : null}
    </div>
  );
}
