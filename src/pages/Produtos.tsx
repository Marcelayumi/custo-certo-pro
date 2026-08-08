import { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Package,
  Save,
  X,
  Search,
  FileText,
  FlaskConical,
  ShoppingBag,
} from 'lucide-react';
import { CabecalhoSecaoCatalogo } from '@/components/ui/CabecalhoSecaoCatalogo';
import { ExpandableProductSection } from '@/components/ui/ExpandableProductSection';
import { useProductCatalog } from '@/hooks/useProductCatalog';
import type { ProdutoListItem } from '@/lib/api/productMappers';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageLoadingSkeleton } from '@/components/ui/PageLoadingSkeleton';
import { BannerErro } from '@/components/ui/BannerErro';
import { InputMoeda } from '@/components/ui/InputMoeda';
import { formatarMoeda, formatarNomeExibicao, formatarPorcentagem, getTipoProdutoLabel } from '@/lib/formatters';
import {
  LABEL_BASE_PRODUCAO,
  LABEL_BASES_PRODUCAO,
  LABEL_PRODUTO,
  LABEL_PRODUTO_REVENDA,
  tipoLegadoParaCadastro,
  type TipoProdutoCadastro,
} from '@/lib/products/productTypePresentation';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { CategoriaProduto, TipoProduto, UnidadeRendimento } from '@/types';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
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
import { Badge } from '@/components/ui/badge';
import { useNavigate } from 'react-router-dom';
import { rotaPrecificacaoProduto } from '@/lib/navigation/precificacao';
import { useProductHealth } from '@/hooks/useProductHealth';
import { MARGEM_MINIMA_SAUDAVEL } from '@/lib/productHealth';
import { PRODUTO_FICHA_VINCULADA_MSG } from '@/lib/api/apiError';
import { GuidedStepBanner } from '@/components/onboarding/GuidedStepBanner';
import { useGuidedCelebration } from '@/hooks/useGuidedCelebration';
import { useInsumos, isEmbalagemInsumo } from '@/hooks/useInsumos';
import { useTenantId } from '@/lib/auth/tenantScope';
import {
  deveExibirRecomendacaoIngredientes,
  dismissRecomendacaoIngredientes,
} from '@/lib/onboarding/produtosOnboarding';
import {
  deveExibirModalBaseProducao,
  dismissModalBaseProducao,
} from '@/lib/onboarding/modalBaseProducao';
import { ModalRecomendacaoIngredientes } from '@/components/produtos/ModalRecomendacaoIngredientes';
import { ProdutoSalvoConfirmacaoModal } from '@/components/produtos/ProdutoSalvoConfirmacaoModal';
import { AssistenteInteligenteProdutos } from '@/components/produtos/AssistenteInteligenteProdutos';
import { consumirCadastroProdutoPendente } from '@/lib/navigation/produtosCadastro';
import { solicitarNavegacaoContextual } from '@/lib/navigation/navegacaoContextual';
import { useGuiaNavegacaoContextual } from '@/hooks/useGuiaNavegacaoContextual';
import {
  construirAssistenteProdutos,
  type PendenciaAssistenteProdutosId,
} from '@/lib/produtos/assistenteProdutos';
import { TooltipAjuda } from '@/components/ui/TooltipAjuda';
import { AJUDA_BASE_PRODUCAO } from '@/lib/ajuda/conteudosProdutos';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { useBulkSelection } from '@/hooks/useBulkSelection';
import { BulkDeleteConfirmDialog, BulkDeleteResultDialog } from '@/components/bulkDelete/BulkDeleteDialogs';
import { BulkSelectionToolbar } from '@/components/bulkDelete/BulkSelectionToolbar';
import { bulkDeleteProdutos } from '@/lib/bulkDelete/api';
import { isBulkDeleteEnabled } from '@/lib/bulkDelete/flag';
import {
  mensagemFeedbackBulkDelete,
  particionarExclusaoBulk,
} from '@/lib/bulkDelete/particionarExclusao';
import type { BulkDeleteItemResult } from '@/lib/bulkDelete/tipos';

const BADGE_BASE =
  'h-5 shrink-0 px-1.5 text-[10px] font-normal whitespace-nowrap';

interface FormProduto {
  nome: string;
  tipoCadastro: TipoProdutoCadastro;
  preco_venda: number;
  custo_compra: number | null;
  rendimento: number;
  unidade_rendimento: UnidadeRendimento;
  categoria: CategoriaProduto;
}

const formInicial: FormProduto = {
  nome: '',
  tipoCadastro: 'produto',
  preco_venda: 0,
  custo_compra: null,
  rendimento: 1,
  unidade_rendimento: 'g',
  categoria: null,
};

function parseRendimentoInput(texto: string): number | null {
  const trimmed = texto.trim();
  if (!trimmed) return null;
  const valor = Number(trimmed);
  if (!Number.isFinite(valor) || valor <= 0) return null;
  return valor;
}

type StatusSemantico = 'positive' | 'attention' | 'neutral' | 'critical';

const badgeSemantico: Record<StatusSemantico, string> = {
  positive: 'bg-positive-surface text-positive-surface-foreground border-positive-surface-foreground/30',
  attention: 'bg-attention-surface text-attention-surface-foreground border-attention-surface-foreground/30',
  neutral: 'bg-neutral-surface text-neutral-surface-foreground border-neutral-surface-foreground/30',
  critical: 'bg-critical-surface text-critical-surface-foreground border-critical-surface-foreground/30',
};

function statusParaBadge(health: import('@/lib/productHealth').ProductHealth): {
  label: string;
  semantico: StatusSemantico;
} {
  const semantico: StatusSemantico =
    health.status === 'CRITICAL'
      ? 'critical'
      : health.status === 'WARNING'
        ? 'attention'
        : 'positive';
  return { label: health.labelStatus, semantico };
}

function bordaCardPorStatus(semantico: StatusSemantico): string {
  if (semantico === 'critical') return 'border-critical-surface-foreground/30';
  if (semantico === 'attention') return 'border-attention-surface-foreground/30';
  if (semantico === 'positive') return 'border-positive-surface-foreground/30';
  return 'border-border';
}

/** Ex.: 1000 g → 1 kg · 500 g → 500 g · 2000 ml → 2 litros */
function formatarRendimentoFinal(
  quantidade: number,
  unidade: string | null | undefined,
): string {
  const q = Number(quantidade);
  if (!Number.isFinite(q) || q <= 0) return '—';
  const u = unidade ?? 'g';

  const formatarNumero = (n: number) =>
    Number.isInteger(n) ? String(n) : n.toLocaleString('pt-BR', { maximumFractionDigits: 2 });

  if (u === 'g') {
    if (q >= 1000) {
      const kg = q / 1000;
      return `${formatarNumero(kg)} kg`;
    }
    return `${formatarNumero(q)} g`;
  }

  if (u === 'ml') {
    if (q >= 1000) {
      const litros = q / 1000;
      return litros === 1 ? '1 litro' : `${formatarNumero(litros)} litros`;
    }
    return `${formatarNumero(q)} ml`;
  }

  if (u === 'unidade') {
    return q === 1 ? '1 unidade' : `${formatarNumero(q)} unidades`;
  }

  return `${formatarNumero(q)} ${u}`;
}

function ordenarPorNome<T extends { nome: string }>(lista: T[]): T[] {
  return [...lista].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' }));
}

function agruparProduzidosPorCategoria(produtos: ProdutoListItem[]) {
  return {
    doce: ordenarPorNome(produtos.filter((p) => p.categoria === 'doce')),
    salgado: ordenarPorNome(produtos.filter((p) => p.categoria === 'salgado')),
    outros: ordenarPorNome(produtos.filter((p) => !p.categoria)),
  };
}

export default function Produtos() {
  const navigate = useNavigate();
  const tenantId = useTenantId();
  const { celebration, showCelebration, irParaProximo } = useGuidedCelebration();
  const { insumos, isLoading: loadingInsumos } = useInsumos();
  const {
    produtos,
    isLoading,
    adicionarAsync,
    atualizarAsync,
    removerAsync,
    adicionando,
    atualizando,
    removendo,
    errorMessage,
    isOffline,
    refetch,
    fichas,
  } = useProductCatalog('produtos');
  const { porProdutoId: saudePorProduto, report: productHealthReport } = useProductHealth(
    produtos,
    fichas,
    null,
    false,
  );

  const [dialogAberto, setDialogAberto] = useState(false);
  const [modalPreparoAberto, setModalPreparoAberto] = useState(false);
  const [naoMostrarModalPreparo, setNaoMostrarModalPreparo] = useState(false);
  const [produtoEditando, setProdutoEditando] = useState<ProdutoListItem | null>(null);
  const [produtoExcluir, setProdutoExcluir] = useState<ProdutoListItem | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [form, setForm] = useState<FormProduto>(formInicial);
  const [rendimentoTexto, setRendimentoTexto] = useState('1');
  const [erroRendimento, setErroRendimento] = useState<string | null>(null);
  const [busca, setBusca] = useState('');
  const [modalRecomendacaoAberto, setModalRecomendacaoAberto] = useState(false);
  const [confirmacaoProdutoAberta, setConfirmacaoProdutoAberta] = useState(false);
  const [celebracaoPrimeiroProdutoPendente, setCelebracaoPrimeiroProdutoPendente] = useState<string | null>(
    null,
  );
  const [filtroAssistente, setFiltroAssistente] = useState<PendenciaAssistenteProdutosId | null>(null);
  const bulkEnabled = isBulkDeleteEnabled();
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);
  const [bulkExcluindo, setBulkExcluindo] = useState(false);
  const [bulkResultado, setBulkResultado] = useState<{
    excluidos: number;
    falhas: BulkDeleteItemResult[];
  } | null>(null);
  const produtoFormScrollRef = useRef<HTMLDivElement>(null);
  const produtoNomeInputRef = useRef<HTMLInputElement>(null);

  const guiaOutros = useGuiaNavegacaoContextual({
    destino: 'produtos',
    focosAceitos: ['outros'],
    aceitarFocoSemPayload: true,
    onAtivar: () => {
      setBusca('');
      setFiltroAssistente('outros');
    },
  });

  useEffect(() => {
    if (guiaOutros.tick === 0) return;
    const timer = window.setTimeout(() => {
      document.getElementById('secao-catalogo-outros')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [guiaOutros.tick]);

  useEffect(() => {
    if (!dialogAberto) return;
    produtoFormScrollRef.current?.scrollTo({ top: 0 });
  }, [dialogAberto, produtoEditando]);

  const totalIngredientes = useMemo(
    () => insumos.filter((item) => !isEmbalagemInsumo(item)).length,
    [insumos],
  );

  useEffect(() => {
    if (isLoading || loadingInsumos) return;
    if (!deveExibirRecomendacaoIngredientes(tenantId, totalIngredientes)) return;
    setModalRecomendacaoAberto(true);
  }, [isLoading, loadingInsumos, tenantId, totalIngredientes]);

  const produtoExcluirTemFicha = produtoExcluir
    ? fichas.some((f) => f.produto_id === produtoExcluir.id)
    : false;

  const buscaAtiva = busca.trim().length > 0;

  const { produtosRevenda, produtosProduzidos, produtosPreparo } = useMemo(() => {
    const termo = busca.toLowerCase().trim();
    const filtrados = termo
      ? produtos.filter((p) => p.nome.toLowerCase().includes(termo))
      : produtos;

    return {
      produtosRevenda: ordenarPorNome(filtrados.filter((p) => p.tipo === 'revenda')),
      produtosProduzidos: filtrados.filter((p) => p.tipo === 'unitario' || p.tipo === 'receita'),
      produtosPreparo: ordenarPorNome(filtrados.filter((p) => p.tipo === 'preparo')),
    };
  }, [produtos, busca]);

  const produzidosPorCategoria = useMemo(
    () => agruparProduzidosPorCategoria(produtosProduzidos),
    [produtosProduzidos],
  );

  const idsElegiveisBulk = useMemo(() => {
    if (filtroAssistente === 'outros') {
      return produzidosPorCategoria.outros.map((p) => p.id);
    }
    return [
      ...produzidosPorCategoria.doce,
      ...produzidosPorCategoria.salgado,
      ...produzidosPorCategoria.outros,
      ...produtosPreparo,
      ...produtosRevenda,
    ].map((p) => p.id);
  }, [filtroAssistente, produzidosPorCategoria, produtosPreparo, produtosRevenda]);

  const [idsVisiveisPorSecao, setIdsVisiveisPorSecao] = useState<Record<string, string[]>>({});
  const idsVisiveisBulk = useMemo(
    () => Object.values(idsVisiveisPorSecao).flat(),
    [idsVisiveisPorSecao],
  );
  const registrarVisiveisSecao = useCallback((secao: string, ids: string[]) => {
    setIdsVisiveisPorSecao((prev) => {
      const atual = prev[secao];
      if (
        atual &&
        atual.length === ids.length &&
        atual.every((id, i) => id === ids[i])
      ) {
        return prev;
      }
      return { ...prev, [secao]: ids };
    });
  }, []);

  const bulk = useBulkSelection(idsElegiveisBulk, idsVisiveisBulk);

  const particionamentoBulk = useMemo(() => {
    const catalogo = [
      ...produzidosPorCategoria.doce,
      ...produzidosPorCategoria.salgado,
      ...produzidosPorCategoria.outros,
      ...produtosPreparo,
      ...produtosRevenda,
    ];
    const idsComFicha = new Set(fichas.map((f) => f.produto_id));
    return particionarExclusaoBulk({
      itens: catalogo,
      idsSelecionados: bulk.idsSelecionados,
      motivoBloqueio: (p) => {
        if (idsComFicha.has(p.id)) {
          return 'Possui ficha técnica. Exclua a ficha técnica primeiro, se desejar remover o produto.';
        }
        return null;
      },
    });
  }, [
    bulk.idsSelecionados,
    produzidosPorCategoria,
    produtosPreparo,
    produtosRevenda,
    fichas,
  ]);

  const assistenteProdutos = useMemo(() => {
    const itens = productHealthReport.itens;
    const produtosEmRisco = itens.filter(
      (i) => i.tipo !== 'preparo' && i.status === 'CRITICAL',
    ).length;
    const produtosSemFicha = itens.filter((i) =>
      i.motivosWarning.includes('ficha_tecnica_pendente'),
    ).length;
    const produtosSemPreco = itens.filter((i) => {
      if (i.tipo === 'preparo') return false;
      if (i.motivosWarning.includes('ficha_tecnica_pendente')) return false;
      return i.motivosWarning.includes('preco_nao_definido');
    }).length;
    const produtosOutros = produtos.filter(
      (p) => (p.tipo === 'unitario' || p.tipo === 'receita') && !p.categoria,
    ).length;

    return construirAssistenteProdutos({
      produtosEmRisco,
      produtosSemFicha,
      produtosSemPreco,
      produtosOutros,
      totalProdutos: produtos.length,
    });
  }, [productHealthReport, produtos]);

  const idsProdutosEmRisco = useMemo(
    () =>
      productHealthReport.itens
        .filter((i) => i.tipo !== 'preparo' && i.status === 'CRITICAL')
        .map((i) => i.produtoId),
    [productHealthReport],
  );

  const idsProdutosSemPreco = useMemo(
    () =>
      productHealthReport.itens
        .filter(
          (i) =>
            i.tipo !== 'preparo' &&
            !i.motivosWarning.includes('ficha_tecnica_pendente') &&
            i.motivosWarning.includes('preco_nao_definido'),
        )
        .map((i) => i.produtoId),
    [productHealthReport],
  );

  const idsProdutosSemFicha = useMemo(
    () =>
      productHealthReport.itens
        .filter((i) => i.motivosWarning.includes('ficha_tecnica_pendente'))
        .map((i) => i.produtoId),
    [productHealthReport],
  );

  const resolverPendenciaAssistente = useCallback(
    (id: PendenciaAssistenteProdutosId) => {
      if (id === 'em-risco') {
        setFiltroAssistente(null);
        navigate(
          solicitarNavegacaoContextual({
            origem: 'produtos',
            pendencia: 'prejuizo',
            destino: 'precificacao',
            produtoIds: idsProdutosEmRisco,
            mensagemContexto: 'Você veio de Produtos para revisar preços com risco de prejuízo.',
            mensagemOrientacao:
              'Revise os produtos com risco de prejuízo listados no Assistente Inteligente.',
          }),
        );
        return;
      }

      if (id === 'sem-ficha') {
        setFiltroAssistente(null);
        navigate(
          solicitarNavegacaoContextual({
            origem: 'produtos',
            pendencia: 'sem-ficha',
            destino: 'fichas-tecnicas',
            produtoIds: idsProdutosSemFicha,
            mensagemOrientacao: 'Os produtos sem ficha técnica estão listados aqui.',
          }),
        );
        return;
      }

      if (id === 'sem-preco') {
        setFiltroAssistente(null);
        navigate(
          solicitarNavegacaoContextual({
            origem: 'produtos',
            pendencia: 'sem-preco',
            destino: 'precificacao',
            produtoIds: idsProdutosSemPreco,
            mensagemContexto: 'Você veio de Produtos para definir preços quando quiser.',
            mensagemOrientacao:
              'O preço é opcional nesta fase — defina quando estiver pronto.',
          }),
        );
        return;
      }

      if (id === 'outros') {
        setBusca('');
        setFiltroAssistente('outros');
        window.requestAnimationFrame(() => {
          document.getElementById('secao-catalogo-outros')?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          });
        });
      }
    },
    [navigate, idsProdutosEmRisco, idsProdutosSemFicha, idsProdutosSemPreco],
  );

  const abrirDialogNovo = () => {
    setProdutoEditando(null);
    setForm(formInicial);
    setRendimentoTexto('1');
    setErroRendimento(null);
    setDialogAberto(true);
  };

  const abrirDialogEditar = (produto: ProdutoListItem) => {
    setProdutoEditando(produto);
    setForm({
      nome: produto.nome,
      tipoCadastro: tipoLegadoParaCadastro(produto.tipo as TipoProduto),
      preco_venda: Number(produto.preco_venda),
      custo_compra: produto.custo_compra ? Number(produto.custo_compra) : null,
      rendimento: produto.rendimento || 1,
      unidade_rendimento: produto.unidade_rendimento ?? 'g',
      categoria: produto.categoria ?? null,
    });
    setRendimentoTexto(String(produto.rendimento || 1));
    setErroRendimento(null);
    setDialogAberto(true);
  };

  const abrirModalBaseProducao = () => {
    setNaoMostrarModalPreparo(false);
    setModalPreparoAberto(true);
  };

  const fecharModalBaseProducao = () => {
    if (naoMostrarModalPreparo) {
      dismissModalBaseProducao(tenantId);
    }
    setModalPreparoAberto(false);
  };

  useEffect(() => {
    if (isLoading) return;
    const pendente = consumirCadastroProdutoPendente();
    if (!pendente) return;
    setProdutoEditando(null);
    setForm({ ...formInicial, tipoCadastro: pendente.tipoCadastro });
    setRendimentoTexto('1');
    setErroRendimento(null);
    setDialogAberto(true);
    if (pendente.tipoCadastro === 'preparo' && deveExibirModalBaseProducao(tenantId)) {
      setNaoMostrarModalPreparo(false);
      setModalPreparoAberto(true);
    }
  }, [isLoading, tenantId]);

  const handleTipoChange = (value: TipoProdutoCadastro) => {
    if (value === 'preparo') {
      const eraOutroTipo = form.tipoCadastro !== 'preparo';
      setRendimentoTexto('1');
      setErroRendimento(null);
      setForm({ ...form, tipoCadastro: value, rendimento: 1 });
      if (eraOutroTipo && deveExibirModalBaseProducao(tenantId)) {
        abrirModalBaseProducao();
      }
      return;
    }
    setErroRendimento(null);
    setForm({ ...form, tipoCadastro: value });
  };

  const liberarCelebracaoPrimeiroProduto = () => {
    if (celebracaoPrimeiroProdutoPendente) {
      showCelebration('primeiro_produto', { produtoId: celebracaoPrimeiroProdutoPendente });
      setCelebracaoPrimeiroProdutoPendente(null);
    }
  };

  const handleFecharConfirmacaoProduto = () => {
    setConfirmacaoProdutoAberta(false);
    liberarCelebracaoPrimeiroProduto();
  };

  const handleCadastrarOutroProduto = () => {
    setConfirmacaoProdutoAberta(false);
    liberarCelebracaoPrimeiroProduto();
    abrirDialogNovo();
  };

  const handleRendimentoBlur = () => {
    const parsed = parseRendimentoInput(rendimentoTexto);
    if (parsed === null) {
      if (!rendimentoTexto.trim()) {
        setRendimentoTexto('1');
        setForm((prev) => ({ ...prev, rendimento: 1 }));
        setErroRendimento(null);
        return;
      }
      setErroRendimento('Informe um número maior que zero.');
      return;
    }
    setRendimentoTexto(String(parsed));
    setForm((prev) => ({ ...prev, rendimento: parsed }));
    setErroRendimento(null);
  };

  const salvar = async () => {
    if (!form.nome.trim() || !form.tipoCadastro) return;

    let rendimentoSalvar = 1;
    let tipoLegado: TipoProduto;

    if (form.tipoCadastro === 'preparo') {
      const parsed = parseRendimentoInput(rendimentoTexto);
      if (parsed === null) {
        setErroRendimento('Informe quanto esta base para produção rende (número maior que zero).');
        return;
      }
      rendimentoSalvar = parsed;
      setForm((prev) => ({ ...prev, rendimento: parsed }));
      setRendimentoTexto(String(parsed));
      tipoLegado = 'preparo';
    } else if (form.tipoCadastro === 'revenda') {
      tipoLegado = 'revenda';
    } else if (
      produtoEditando &&
      (produtoEditando.tipo === 'unitario' || produtoEditando.tipo === 'receita')
    ) {
      tipoLegado = produtoEditando.tipo as TipoProduto;
      rendimentoSalvar = produtoEditando.rendimento || 1;
    } else {
      tipoLegado = 'unitario';
      rendimentoSalvar = 1;
    }

    const totalProdutosAntes = produtos.length;
    setSalvando(true);
    try {
      const dados = {
        nome: form.nome,
        tipo: tipoLegado,
        preco_venda: form.tipoCadastro === 'preparo' ? 0 : form.preco_venda,
        custo_compra: form.tipoCadastro === 'revenda' ? form.custo_compra : null,
        rendimento: form.tipoCadastro === 'preparo' ? rendimentoSalvar : form.tipoCadastro === 'produto' ? rendimentoSalvar : 1,
        unidade_rendimento: form.tipoCadastro === 'preparo' ? form.unidade_rendimento : null,
        categoria: form.tipoCadastro !== 'revenda' && form.tipoCadastro !== 'preparo' ? form.categoria : null,
      };

      if (produtoEditando) {
        await atualizarAsync({
          id: produtoEditando.id,
          version: produtoEditando.version,
          ativo: produtoEditando.ativo ?? true,
          ...dados,
        });
        setDialogAberto(false);
        setForm(formInicial);
        setRendimentoTexto('1');
        setErroRendimento(null);
        setProdutoEditando(null);
      } else {
        const criado = await adicionarAsync({
          ...dados,
          skipDefaultToast: true,
        });
        if (totalProdutosAntes === 0) {
          setCelebracaoPrimeiroProdutoPendente(criado.id);
        }
        setDialogAberto(false);
        setForm(formInicial);
        setRendimentoTexto('1');
        setErroRendimento(null);
        setProdutoEditando(null);
        setConfirmacaoProdutoAberta(true);
      }
    } finally {
      setSalvando(false);
    }
  };

  const confirmarExclusao = async () => {
    if (!produtoExcluir) return;
    try {
      await removerAsync(produtoExcluir.id);
      setProdutoExcluir(null);
    } catch {
      /* toast no hook */
    }
  };

  const executarBulkDelete = async () => {
    const ids = particionamentoBulk.liberados.map((p) => p.id);
    if (ids.length === 0) {
      setBulkConfirmOpen(false);
      return;
    }
    setBulkExcluindo(true);
    try {
      const res = await bulkDeleteProdutos({ ids });
      await refetch();
      setBulkConfirmOpen(false);
      bulk.cancelar();
      setBulkResultado({
        excluidos: res.excluidos,
        falhas: [
          ...particionamentoBulk.bloqueados.map((b) => ({
            id: b.id,
            nome: b.nome,
            excluido: false,
            mensagemErro: b.motivo,
          })),
          ...res.itens.filter((i) => !i.excluido),
        ],
      });
      toast.success(
        mensagemFeedbackBulkDelete(res.excluidos, res.falhas + particionamentoBulk.bloqueados.length, 'produto'),
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não foi possível excluir em massa.');
    } finally {
      setBulkExcluindo(false);
    }
  };

  const irParaPrecificacao = (produtoId: string, event: React.MouseEvent) => {
    event.stopPropagation();
    navigate(rotaPrecificacaoProduto(produtoId));
  };

  const renderProdutoCard = (produto: ProdutoListItem) => {
    const saude = saudePorProduto.get(produto.id);
    const status = saude
      ? statusParaBadge(saude)
      : { label: 'Informação pendente', semantico: 'attention' as StatusSemantico };
    const precisaFicha = saude?.motivosWarning.includes('ficha_tecnica_pendente') ?? false;
    const emRisco = saude?.status === 'CRITICAL';
    const precoVenda = Number(produto.preco_venda);
    const precoDefinido = precoVenda > 0;
    const custoCompra = produto.custo_compra != null ? Number(produto.custo_compra) : null;
    const isRevenda = produto.tipo === 'revenda';
    const isPreparo = produto.tipo === 'preparo';

    const margemRevenda =
      isRevenda && precoDefinido && custoCompra != null && custoCompra > 0
        ? ((precoVenda - custoCompra) / precoVenda) * 100
        : saude?.margemClassificacao !== 'INDEFINIDA'
          ? saude?.margemPercentual
          : null;

    const corMargem =
      margemRevenda == null
        ? 'text-muted-foreground'
        : margemRevenda < 0
          ? 'text-critical-surface-foreground'
          : margemRevenda < MARGEM_MINIMA_SAUDAVEL
            ? 'text-attention-surface-foreground'
            : 'text-positive-surface-foreground';

    return (
      <Card
        key={produto.id}
        className={cn(
          'animate-fade-in cursor-pointer transition-all hover:shadow-md hover:border-primary/40',
          bordaCardPorStatus(status.semantico),
          bulk.modoSelecao &&
            bulk.selecionados.has(produto.id) &&
            'ring-2 ring-primary/60 border-primary/50',
        )}
        onClick={() => {
          if (bulk.modoSelecao) {
            bulk.toggle(produto.id);
            return;
          }
          abrirDialogEditar(produto);
        }}
      >
        <CardContent className="pt-4 pb-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2 flex-1 min-w-0">
              {bulkEnabled && bulk.modoSelecao ? (
                <div
                  className="shrink-0 pt-0.5"
                  onClick={(e) => e.stopPropagation()}
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  <Checkbox
                    checked={bulk.selecionados.has(produto.id)}
                    onCheckedChange={() => bulk.toggle(produto.id)}
                    aria-label={`Selecionar ${formatarNomeExibicao(produto.nome)}`}
                  />
                </div>
              ) : null}
              <div className="flex-1 min-w-0 space-y-2">
              <p className="font-medium truncate">{formatarNomeExibicao(produto.nome)}</p>

              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="outline" className={cn(BADGE_BASE, badgeSemantico.neutral)}>
                  {getTipoProdutoLabel(produto.tipo)}
                </Badge>
                <Badge variant="outline" className={cn(BADGE_BASE, badgeSemantico[status.semantico])}>
                  {status.semantico === 'positive' ? '✓ ' : ''}
                  {status.label}
                </Badge>
              </div>

              {precisaFicha && (
                <div className="space-y-0.5 text-xs leading-relaxed text-muted-foreground">
                  <p>Este produto ainda não possui ficha técnica.</p>
                  <p>Sem ficha técnica o custo real não pode ser calculado.</p>
                </div>
              )}

              {emRisco && !precisaFicha && (
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Este produto está sendo vendido abaixo da margem recomendada.
                </p>
              )}

              <div className="pt-0.5" onClick={(e) => e.stopPropagation()}>
                {isPreparo ? (
                  <div className="rounded-lg border border-neutral-surface-foreground/15 bg-neutral-surface/40 px-3 py-2">
                    <p className="text-[11px] text-muted-foreground">Rendimento final</p>
                    <p className="text-sm font-semibold tabular-nums text-foreground mt-0.5">
                      {formatarRendimentoFinal(
                        Number(produto.rendimento),
                        produto.unidade_rendimento,
                      )}
                    </p>
                  </div>
                ) : isRevenda && precoDefinido ? (
                  <div className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-xs text-muted-foreground">Preço de compra</span>
                      <span className="text-sm font-medium tabular-nums">
                        {custoCompra != null && custoCompra > 0 ? formatarMoeda(custoCompra) : '—'}
                      </span>
                    </div>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-xs text-muted-foreground">Preço de venda</span>
                      <span className="text-sm font-semibold tabular-nums">{formatarMoeda(precoVenda)}</span>
                    </div>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-xs text-muted-foreground">Margem</span>
                      <span className={cn('text-sm font-semibold tabular-nums', corMargem)}>
                        {margemRevenda != null ? formatarPorcentagem(margemRevenda) : '—'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => irParaPrecificacao(produto.id, e)}
                      className="text-xs text-primary hover:text-primary/80 hover:underline inline-flex items-center gap-1 font-medium"
                    >
                      Revisar na Precificação →
                    </button>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {precoDefinido && (
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="text-xs text-muted-foreground">Preço de venda</span>
                        <span className="text-sm font-semibold tabular-nums">{formatarMoeda(precoVenda)}</span>
                      </div>
                    )}
                    {!precisaFicha && (
                      <button
                        type="button"
                        onClick={(e) => irParaPrecificacao(produto.id, e)}
                        className="text-xs text-primary hover:text-primary/80 hover:underline inline-flex items-center gap-1 font-medium"
                      >
                        {precoDefinido
                          ? 'Revisar na Precificação →'
                          : 'Definir preço na Precificação →'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
            </div>

            <div className="flex gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
              {!bulk.modoSelecao ? (
                <>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => abrirDialogEditar(produto)}
              >
                <Pencil size={16} strokeWidth={1.75} />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-destructive hover:text-destructive"
                onClick={() => setProdutoExcluir(produto)}
              >
                <Trash2 size={16} strokeWidth={1.75} />
              </Button>
                </>
              ) : null}
            </div>
          </div>

          {precisaFicha && !bulk.modoSelecao && (
            <div className="pt-3 mt-3 border-t border-border" onClick={(e) => e.stopPropagation()}>
              <Button
                variant="outline"
                size="sm"
                className="w-full text-xs border-attention-surface-foreground/40 bg-background text-attention-surface-foreground hover:bg-attention-surface hover:text-attention-surface-foreground"
                onClick={() => navigate('/fichas-tecnicas')}
              >
                <FileText size={14} strokeWidth={1.75} className="mr-2" />
                Criar ficha técnica
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    );
  };

  if (isLoading) {
    return <PageLoadingSkeleton />;
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        titulo="Produtos"
        acao={
          <div className="flex flex-wrap items-center gap-2">
            {bulkEnabled ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => (bulk.modoSelecao ? bulk.cancelar() : bulk.ativar())}
              >
                {bulk.modoSelecao ? 'Cancelar seleção' : 'Selecionar itens'}
              </Button>
            ) : null}
            <Button onClick={abrirDialogNovo}>
              <Plus size={18} className="mr-2" />
              Novo Produto
            </Button>
          </div>
        }
      />

      {celebration && (
        <GuidedStepBanner celebration={celebration} onContinuar={irParaProximo} />
      )}

      {isOffline && errorMessage && (
        <BannerErro mensagem={errorMessage} onRetry={() => refetch()} />
      )}

      <AssistenteInteligenteProdutos
        resumo={assistenteProdutos}
        onResolverPendencia={resolverPendenciaAssistente}
      />

      {produtos.length === 0 && !isOffline ? (
        <EmptyState
          icon={Package}
          titulo="Nenhum produto cadastrado ainda"
          descricao="Cadastre os produtos que você vende para começar a calcular custos, precificar e acompanhar suas metas."
          acao={{
            label: 'Cadastrar primeiro produto',
            onClick: abrirDialogNovo,
          }}
        />
      ) : produtos.length > 0 ? (
        <div className="space-y-8">
          {filtroAssistente === 'outros' ? (
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <p className="text-muted-foreground">
                Exibindo apenas produtos classificados como &quot;Outros&quot;.
              </p>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-primary"
                onClick={() => setFiltroAssistente(null)}
              >
                Exibir todos
              </Button>
            </div>
          ) : null}

          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground" size={18} />
            <Input
              placeholder="Buscar produto pelo nome..."
              value={busca}
              onChange={(e) => {
                setFiltroAssistente(null);
                setBusca(e.target.value);
              }}
              className="pl-10 bg-background"
            />
          </div>

          {bulkEnabled && bulk.modoSelecao ? (
            <BulkSelectionToolbar
              quantidade={bulk.quantidade}
              totalVisiveis={bulk.totalVisiveis}
              rotuloItens="produtos"
              excluindo={bulkExcluindo}
              onSelecionarTodosVisiveis={bulk.selecionarTodosVisiveis}
              onLimparSelecao={bulk.desmarcarTodos}
              onExcluir={() => setBulkConfirmOpen(true)}
              onCancelar={bulk.cancelar}
            />
          ) : null}

          {produzidosPorCategoria.doce.length === 0 &&
            produzidosPorCategoria.salgado.length === 0 &&
            produzidosPorCategoria.outros.length === 0 &&
            produtosRevenda.length === 0 &&
            produtosPreparo.length === 0 &&
            buscaAtiva && (
            <EmptyState
              variant="inline"
              icon={Search}
              titulo={`Nenhum produto encontrado para "${busca}"`}
              descricao="Tente outro termo ou limpe o campo de busca."
            />
          )}

          {filtroAssistente !== 'outros' && produzidosPorCategoria.doce.length > 0 && (
            <ExpandableProductSection
              cabecalho={
                <CabecalhoSecaoCatalogo
                  categoria="doce"
                  titulo="Doces"
                  contador={produzidosPorCategoria.doce.length}
                />
              }
              itens={produzidosPorCategoria.doce}
              buscaAtiva={buscaAtiva}
              renderItem={renderProdutoCard}
              getItemKey={(produto) => produto.id}
              getItemId={(produto) => produto.id}
              onItensVisiveisChange={(ids) => registrarVisiveisSecao('doce', ids)}
              estiloCatalogo
            />
          )}

          {filtroAssistente !== 'outros' && produzidosPorCategoria.salgado.length > 0 && (
            <ExpandableProductSection
              cabecalho={
                <CabecalhoSecaoCatalogo
                  categoria="salgado"
                  titulo="Salgados"
                  contador={produzidosPorCategoria.salgado.length}
                />
              }
              itens={produzidosPorCategoria.salgado}
              buscaAtiva={buscaAtiva}
              renderItem={renderProdutoCard}
              getItemKey={(produto) => produto.id}
              getItemId={(produto) => produto.id}
              onItensVisiveisChange={(ids) => registrarVisiveisSecao('salgado', ids)}
              estiloCatalogo
            />
          )}

          {filtroAssistente !== 'outros' && produtosPreparo.length > 0 && (
            <ExpandableProductSection
              cabecalho={
                <CabecalhoSecaoCatalogo
                  categoria="preparo"
                  titulo={LABEL_BASES_PRODUCAO}
                  contador={produtosPreparo.length}
                  rotuloContador="itens"
                />
              }
              itens={produtosPreparo}
              buscaAtiva={buscaAtiva}
              renderItem={renderProdutoCard}
              getItemKey={(produto) => produto.id}
              getItemId={(produto) => produto.id}
              onItensVisiveisChange={(ids) => registrarVisiveisSecao('preparo', ids)}
              estiloCatalogo
            />
          )}

          {filtroAssistente !== 'outros' && produtosRevenda.length > 0 && (
            <ExpandableProductSection
              cabecalho={
                <CabecalhoSecaoCatalogo
                  categoria="revenda"
                  titulo="Produtos para Revenda"
                  contador={produtosRevenda.length}
                />
              }
              itens={produtosRevenda}
              buscaAtiva={buscaAtiva}
              renderItem={renderProdutoCard}
              getItemKey={(produto) => produto.id}
              getItemId={(produto) => produto.id}
              onItensVisiveisChange={(ids) => registrarVisiveisSecao('revenda', ids)}
              estiloCatalogo
            />
          )}

          {produzidosPorCategoria.outros.length > 0 && (
            <div id="secao-catalogo-outros" className="scroll-mt-6">
              <ExpandableProductSection
                cabecalho={
                  <CabecalhoSecaoCatalogo
                    categoria="outros"
                    titulo="Outros"
                    contador={produzidosPorCategoria.outros.length}
                    aviso={
                      <>
                        Existem produtos classificados como &quot;Outros&quot;. Sempre que possível utilize
                        categorias específicas para melhorar os relatórios.
                      </>
                    }
                  />
                }
                itens={produzidosPorCategoria.outros}
                buscaAtiva={buscaAtiva}
                renderItem={renderProdutoCard}
                getItemKey={(produto) => produto.id}
                getItemId={(produto) => produto.id}
                onItensVisiveisChange={(ids) => registrarVisiveisSecao('outros', ids)}
                estiloCatalogo
              />
            </div>
          )}
        </div>
      ) : null}

      {/* Dialog de Cadastro/Edição */}
      <Dialog open={dialogAberto} onOpenChange={setDialogAberto}>
        <DialogContent
          className="w-[calc(100%-2rem)] sm:max-w-lg max-h-[calc(100vh-2rem)] !flex flex-col gap-0 overflow-hidden bg-card p-0"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            window.requestAnimationFrame(() => {
              produtoFormScrollRef.current?.scrollTo({ top: 0 });
              produtoNomeInputRef.current?.focus({ preventScroll: true });
            });
          }}
        >
          <DialogHeader className="shrink-0 space-y-1.5 px-6 pb-3 pt-6 text-left">
            <DialogTitle>
              {produtoEditando ? 'Editar Produto' : 'Novo Produto'}
            </DialogTitle>
            <DialogDescription>
              Informe exatamente os dados do produto.
            </DialogDescription>
          </DialogHeader>
          <div
            ref={produtoFormScrollRef}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6"
          >
          <div className="space-y-4 py-2">
            <div>
              <Label className="input-label">Nome do Produto</Label>
              <Input
                ref={produtoNomeInputRef}
                placeholder="Ex: Açaí 500ml"
                value={form.nome}
                onChange={(e) => setForm({ ...form, nome: e.target.value })}
                className="bg-background"
              />
            </div>
            
            <div>
              <Label className="input-label">Tipo de Produto</Label>
              <RadioGroup 
                value={form.tipoCadastro} 
                onValueChange={(value: TipoProdutoCadastro) => handleTipoChange(value)}
                className="mt-2 space-y-2"
              >
                <label
                  htmlFor="produto"
                  className={cn(
                    'flex items-start gap-3 p-3 rounded-lg border bg-background cursor-pointer transition-colors',
                    form.tipoCadastro === 'produto'
                      ? 'border-primary bg-primary/5 shadow-sm'
                      : 'hover:border-primary/40',
                  )}
                >
                  <RadioGroupItem value="produto" id="produto" className="mt-0.5" />
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-neutral-surface-foreground/15 bg-neutral-surface/40 text-muted-foreground">
                    <Package size={16} strokeWidth={1.75} aria-hidden />
                  </span>
                  <div className="flex-1 min-w-0">
                    <span className="font-medium text-sm">{LABEL_PRODUTO}</span>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Produzido internamente para venda ao cliente.
                    </p>
                  </div>
                </label>
                <label
                  htmlFor="preparo"
                  className={cn(
                    'flex items-start gap-3 p-3 rounded-lg border bg-background cursor-pointer transition-colors',
                    form.tipoCadastro === 'preparo'
                      ? 'border-primary bg-primary/5 shadow-sm'
                      : 'hover:border-primary/40',
                  )}
                >
                  <RadioGroupItem value="preparo" id="preparo" className="mt-0.5" />
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-neutral-surface-foreground/15 bg-neutral-surface/40 text-muted-foreground">
                    <FlaskConical size={16} strokeWidth={1.75} aria-hidden />
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-medium text-sm">{LABEL_BASE_PRODUCAO}</span>
                      <span
                        className="inline-flex"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                        }}
                      >
                        <TooltipAjuda {...AJUDA_BASE_PRODUCAO} side="right" />
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Preparação usada na fabricação de outros produtos.
                    </p>
                  </div>
                </label>
                <label
                  htmlFor="revenda"
                  className={cn(
                    'flex items-start gap-3 p-3 rounded-lg border bg-background cursor-pointer transition-colors',
                    form.tipoCadastro === 'revenda'
                      ? 'border-primary bg-primary/5 shadow-sm'
                      : 'hover:border-primary/40',
                  )}
                >
                  <RadioGroupItem value="revenda" id="revenda" className="mt-0.5" />
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-neutral-surface-foreground/15 bg-neutral-surface/40 text-muted-foreground">
                    <ShoppingBag size={16} strokeWidth={1.75} aria-hidden />
                  </span>
                  <div className="flex-1 min-w-0">
                    <span className="font-medium text-sm">{LABEL_PRODUTO_REVENDA}</span>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Comprado pronto para comercialização. Sem ficha técnica.
                    </p>
                  </div>
                </label>
              </RadioGroup>
            </div>

            {form.tipoCadastro === 'produto' && (
              <div className="space-y-2 rounded-xl border border-primary/20 border-l-4 border-l-primary bg-primary/5 px-4 py-4">
                <Label className="text-base font-semibold text-foreground">Categoria</Label>
                <Select 
                  value={form.categoria || ''} 
                  onValueChange={(value: string) => setForm({ ...form, categoria: value as CategoriaProduto })}
                >
                  <SelectTrigger className="bg-background">
                    <SelectValue placeholder="Selecione uma categoria" />
                  </SelectTrigger>
                  <SelectContent className="bg-popover border shadow-lg">
                    <SelectItem value="doce">Doce</SelectItem>
                    <SelectItem value="salgado">Salgado</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Organiza o produto nos relatórios de vendas e lucratividade.
                </p>
              </div>
            )}

            {form.tipoCadastro === 'preparo' && (
              <div className="space-y-3">
                <div>
                  <Label className="input-label">Quanto esta base para produção rende?</Label>
                  <Input
                    type="number"
                    placeholder="Ex: 4200 (gramas de brigadeiro)"
                    value={rendimentoTexto}
                    onChange={(e) => {
                      setRendimentoTexto(e.target.value);
                      setErroRendimento(null);
                    }}
                    onBlur={handleRendimentoBlur}
                    className="bg-background"
                    step="any"
                  />
                  {erroRendimento && (
                    <p className="text-xs text-critical-surface-foreground mt-1">{erroRendimento}</p>
                  )}
                </div>
                <div>
                  <Label className="input-label">Unidade do rendimento</Label>
                  <Select
                    value={form.unidade_rendimento}
                    onValueChange={(value: UnidadeRendimento) => setForm({ ...form, unidade_rendimento: value })}
                  >
                    <SelectTrigger className="bg-background">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-popover border shadow-lg">
                      <SelectItem value="g">Gramas (g)</SelectItem>
                      <SelectItem value="ml">Mililitros (ml)</SelectItem>
                      <SelectItem value="unidade">Unidades (un)</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-[11px] text-muted-foreground mt-1">
                    Após a ficha técnica, o custo será calculado por {form.unidade_rendimento === 'unidade' ? 'unidade' : form.unidade_rendimento}.
                  </p>
                </div>
              </div>
            )}

            {form.tipoCadastro === 'revenda' && (
              <div>
                <Label className="input-label">Quanto você paga por unidade?</Label>
                <InputMoeda
                  value={form.custo_compra || 0}
                  onChange={(valor) => setForm({ ...form, custo_compra: valor })}
                  placeholder="Ex.: R$ 3,50"
                  className="bg-background"
                />
                <p className="text-[11px] text-muted-foreground mt-1">
                  Informe o valor pago por cada unidade vendida.
                </p>
              </div>
            )}

            {form.tipoCadastro !== 'preparo' && (
            <div>
              <Label className="input-label">Preço de venda (opcional)</Label>
              <InputMoeda
                value={form.preco_venda}
                onChange={(valor) => setForm({ ...form, preco_venda: valor })}
                placeholder="Ex.: R$ 12,90"
                className="bg-background"
              />
              <div className={`mt-2 rounded-lg border p-3 text-xs leading-relaxed ${badgeSemantico.attention}`}>
                <p className="font-medium">Ainda não sabe quanto cobrar?</p>
                <p className="mt-1">
                  Após a ficha técnica, o CustoCerto poderá sugerir o preço na Precificação.
                </p>
              </div>
            </div>
            )}
          </div>
          </div>
          <DialogFooter className="shrink-0 gap-2 border-t bg-card px-6 py-4 sm:justify-end">
            <Button variant="outline" onClick={() => setDialogAberto(false)}>
              <X size={16} strokeWidth={1.75} className="mr-2" />
              Cancelar
            </Button>
            <Button
              className="min-w-[8.5rem]"
              onClick={salvar}
              disabled={!form.nome.trim() || adicionando || atualizando || salvando || removendo}
            >
              <Save size={16} strokeWidth={1.75} className="mr-2" />
              {salvando || adicionando || atualizando
                ? 'Salvando...'
                : produtoEditando
                  ? 'Salvar'
                  : 'Cadastrar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!produtoExcluir} onOpenChange={() => setProdutoExcluir(null)}>
        <AlertDialogContent className="bg-card">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {produtoExcluirTemFicha ? 'Não é possível excluir' : 'Excluir produto?'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {produtoExcluirTemFicha ? (
                PRODUTO_FICHA_VINCULADA_MSG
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
            <AlertDialogCancel>{produtoExcluirTemFicha ? 'Entendi' : 'Cancelar'}</AlertDialogCancel>
            {!produtoExcluirTemFicha && (
              <AlertDialogAction
                onClick={confirmarExclusao}
                disabled={removendo}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {removendo ? 'Excluindo...' : 'Excluir'}
              </AlertDialogAction>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog
        open={modalPreparoAberto}
        onOpenChange={(aberto) => {
          if (!aberto) fecharModalBaseProducao();
        }}
      >
        <DialogContent className="sm:max-w-md bg-card">
          <DialogHeader>
            <DialogTitle>O que é uma {LABEL_BASE_PRODUCAO}?</DialogTitle>
            <DialogDescription asChild>
              <div className="space-y-3 text-sm text-muted-foreground pt-2">
                <p>
                  Bases para produção são preparações feitas internamente e utilizadas na fabricação de outros produtos.
                </p>
                <p className="font-medium text-foreground">Exemplos:</p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Massa de pizza</li>
                  <li>Brigadeiro</li>
                  <li>Ganache</li>
                  <li>Recheios</li>
                  <li>Caldas</li>
                  <li>Cremes</li>
                  <li>Molhos</li>
                  <li>Frango desfiado</li>
                  <li>Carne temperada</li>
                </ul>
                <p>
                  Depois de cadastrar uma base para produção, ela poderá ser reutilizada em diversas fichas técnicas apenas informando a quantidade utilizada.
                </p>
              </div>
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center space-x-2 px-1">
            <Checkbox
              id="nao-mostrar-modal-preparo"
              checked={naoMostrarModalPreparo}
              onCheckedChange={(checked) => setNaoMostrarModalPreparo(checked === true)}
            />
            <Label htmlFor="nao-mostrar-modal-preparo" className="cursor-pointer text-sm font-normal text-muted-foreground">
              Não mostrar novamente
            </Label>
          </div>
          <DialogFooter>
            <Button onClick={fecharModalBaseProducao}>Entendi</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ProdutoSalvoConfirmacaoModal
        aberto={confirmacaoProdutoAberta}
        onAbertoChange={setConfirmacaoProdutoAberta}
        onCadastrarOutro={handleCadastrarOutroProduto}
        onFechar={handleFecharConfirmacaoProduto}
      />

      <ModalRecomendacaoIngredientes
        aberto={modalRecomendacaoAberto}
        onAbertoChange={setModalRecomendacaoAberto}
        onCadastrarIngredientes={() => {
          setModalRecomendacaoAberto(false);
          navigate('/ingredientes');
        }}
        onContinuarProdutos={() => {
          dismissRecomendacaoIngredientes(tenantId);
          setModalRecomendacaoAberto(false);
        }}
      />

      {bulkEnabled ? (
        <>
          <BulkDeleteConfirmDialog
            aberto={bulkConfirmOpen}
            onAbertoChange={setBulkConfirmOpen}
            titulo={
              particionamentoBulk.liberados.length > 0
                ? `Excluir ${particionamentoBulk.liberados.length} ${particionamentoBulk.liberados.length === 1 ? 'produto' : 'produtos'}?`
                : 'Nenhum produto pode ser excluído'
            }
            descricao={
              <>
                <p>
                  Você selecionou {bulk.quantidade} produto{bulk.quantidade === 1 ? '' : 's'}.
                  {particionamentoBulk.liberados.length > 0
                    ? ' Esta ação não poderá ser desfeita.'
                    : ''}
                </p>
                {particionamentoBulk.liberados.length > 0 ? (
                  <p>
                    <strong className="text-foreground">
                      {particionamentoBulk.liberados.length}
                    </strong>{' '}
                    {particionamentoBulk.liberados.length === 1
                      ? 'produto pode ser excluído'
                      : 'produtos podem ser excluídos'}
                    .
                  </p>
                ) : null}
                {particionamentoBulk.bloqueados.length > 0 ? (
                  <div className="space-y-1.5">
                    <p>
                      <strong className="text-foreground">
                        {particionamentoBulk.bloqueados.length}
                      </strong>{' '}
                      {particionamentoBulk.bloqueados.length === 1
                        ? 'produto possui vínculo e não pode ser excluído'
                        : 'produtos possuem vínculo e não podem ser excluídos'}
                      :
                    </p>
                    <ul className="max-h-36 overflow-y-auto rounded-md border bg-muted/20 p-2 text-xs space-y-1">
                      {particionamentoBulk.bloqueados.map((b) => (
                        <li key={b.id}>
                          <span className="font-medium text-foreground">
                            {formatarNomeExibicao(b.nome)}
                          </span>
                          <span> — {b.motivo}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </>
            }
            rotuloConfirmar={`Excluir ${particionamentoBulk.liberados.length} ${particionamentoBulk.liberados.length === 1 ? 'produto' : 'produtos'}`}
            excluindo={bulkExcluindo}
            apenasAvisar={particionamentoBulk.liberados.length === 0}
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
