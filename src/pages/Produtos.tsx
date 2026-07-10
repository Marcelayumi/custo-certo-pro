import { useState, useMemo } from 'react';
import { Plus, Pencil, Trash2, Package, Save, X, AlertTriangle, Search, FileText } from 'lucide-react';
import { CabecalhoSecaoCatalogo } from '@/components/ui/CabecalhoSecaoCatalogo';
import { ExpandableProductSection } from '@/components/ui/ExpandableProductSection';
import { useProductCatalog } from '@/hooks/useProductCatalog';
import { loadProductTaxaIds, syncProductTaxas, useProductTaxasCatalogo } from '@/hooks/useProductTaxas';
import type { ProdutoListItem } from '@/lib/api/productMappers';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/EmptyState';
import { InputMoeda } from '@/components/ui/InputMoeda';
import { formatarMoeda, formatarNomeExibicao, getTipoProdutoLabel } from '@/lib/formatters';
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
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { rotaPrecificacaoProduto } from '@/lib/navigation/precificacao';
import { useProductHealth } from '@/hooks/useProductHealth';
import { produtoEhProduzido } from '@/lib/productHealth';
import { PRODUTO_FICHA_VINCULADA_MSG } from '@/lib/api/apiError';

type CategoriaProduto = 'doce' | 'salgado' | null;

interface FormProduto {
  nome: string;
  tipo: TipoProduto;
  preco_venda: number;
  custo_compra: number | null;
  rendimento: number;
  unidade_rendimento: UnidadeRendimento;
  taxas_selecionadas: string[];
  categoria: CategoriaProduto;
}

const formInicial: FormProduto = {
  nome: '',
  tipo: 'unitario',
  preco_venda: 0,
  custo_compra: null,
  rendimento: 1,
  unidade_rendimento: 'g',
  taxas_selecionadas: [],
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
  const { data: taxasVendaApi = [] } = useProductTaxasCatalogo();
  const { porProdutoId: saudePorProduto, report: productHealthReport } = useProductHealth(
    produtos,
    fichas,
    null,
    false,
  );

  const [dialogAberto, setDialogAberto] = useState(false);
  const [modalPreparoAberto, setModalPreparoAberto] = useState(false);
  const [produtoEditando, setProdutoEditando] = useState<ProdutoListItem | null>(null);
  const [produtoExcluir, setProdutoExcluir] = useState<ProdutoListItem | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [form, setForm] = useState<FormProduto>(formInicial);
  const [rendimentoTexto, setRendimentoTexto] = useState('1');
  const [erroRendimento, setErroRendimento] = useState<string | null>(null);
  const [busca, setBusca] = useState('');

  const taxasPercentuais = taxasVendaApi;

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

  const resumoGerencial = useMemo(() => {
    const total = produtos.length;
    const semFicha = productHealthReport.itens.filter((i) =>
      i.motivosWarning.includes('ficha_tecnica_pendente'),
    ).length;
    const todosProntos = semFicha === 0;

    const linhas: string[] = [
      total === 1
        ? 'Você possui 1 produto cadastrado.'
        : `Você possui ${total} produtos cadastrados.`,
    ];

    if (total > 0) {
      if (todosProntos) {
        linhas.push('Todos os produtos estão prontos para precificação.');
      } else if (semFicha === 1) {
        linhas.push('1 produto ainda precisa de ficha técnica.');
      } else {
        linhas.push(`${semFicha} produtos ainda precisam de ficha técnica.`);
      }
    }

    return linhas.join(' ');
  }, [produtos.length, productHealthReport]);

  const abrirDialogNovo = () => {
    setProdutoEditando(null);
    setForm(formInicial);
    setRendimentoTexto('1');
    setErroRendimento(null);
    setDialogAberto(true);
  };

  const abrirDialogEditar = async (produto: ProdutoListItem) => {
    setProdutoEditando(produto);
    let taxasSelecionadas: string[] = [];

    try {
      taxasSelecionadas = await loadProductTaxaIds(produto.id);
    } catch {
      taxasSelecionadas =
        produto.produtos_taxas?.map((t) => t.custo_variavel_id) ?? [];
    }

    setForm({
      nome: produto.nome,
      tipo: produto.tipo as TipoProduto,
      preco_venda: Number(produto.preco_venda),
      custo_compra: produto.custo_compra ? Number(produto.custo_compra) : null,
      rendimento: produto.rendimento || 1,
      unidade_rendimento: produto.unidade_rendimento ?? 'g',
      taxas_selecionadas: taxasSelecionadas,
      categoria: produto.categoria ?? null,
    });
    setRendimentoTexto(String(produto.rendimento || 1));
    setErroRendimento(null);
    setDialogAberto(true);
  };

  const handleTipoChange = (value: TipoProduto) => {
    if (value === 'preparo' && form.tipo !== 'preparo') {
      setModalPreparoAberto(true);
    }
    if (value === 'receita' || value === 'preparo') {
      setRendimentoTexto('1');
      setErroRendimento(null);
      setForm({ ...form, tipo: value, rendimento: 1 });
      return;
    }
    setForm({ ...form, tipo: value });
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
    if (!form.nome.trim() || !form.tipo) return;

    let rendimentoSalvar = form.rendimento;
    if (form.tipo === 'receita' || form.tipo === 'preparo') {
      const parsed = parseRendimentoInput(rendimentoTexto);
      if (parsed === null) {
        setErroRendimento(
          form.tipo === 'receita'
            ? 'Informe quantas unidades a receita rende (número maior que zero).'
            : 'Informe quanto o insumo produzido rende (número maior que zero).',
        );
        return;
      }
      rendimentoSalvar = parsed;
      setForm((prev) => ({ ...prev, rendimento: parsed }));
      setRendimentoTexto(String(parsed));
    }

    const semPrecoVenda = form.tipo !== 'preparo' && form.preco_venda <= 0;
    setSalvando(true);
    try {
      const dados = {
        nome: form.nome,
        tipo: form.tipo,
        preco_venda: form.tipo === 'preparo' ? 0 : form.preco_venda,
        custo_compra: form.tipo === 'revenda' ? form.custo_compra : null,
        rendimento: form.tipo === 'receita' || form.tipo === 'preparo' ? rendimentoSalvar : 1,
        unidade_rendimento: form.tipo === 'preparo' ? form.unidade_rendimento : null,
        categoria: form.tipo !== 'revenda' && form.tipo !== 'preparo' ? form.categoria : null,
      };

      if (produtoEditando) {
        await atualizarAsync({
          id: produtoEditando.id,
          version: produtoEditando.version,
          ativo: produtoEditando.ativo ?? true,
          ...dados,
        });
        if (form.tipo !== 'preparo') {
          await syncProductTaxas(produtoEditando.id, form.taxas_selecionadas);
        }
      } else {
        const criado = await adicionarAsync({
          ...dados,
          skipDefaultToast: semPrecoVenda,
        });
        if (form.tipo !== 'preparo') {
          await syncProductTaxas(criado.id, form.taxas_selecionadas);
        }
        if (semPrecoVenda) {
          toast.success('Produto cadastrado com sucesso.', {
            description:
              'Você poderá definir ou simular o preço de venda na tela Precificar Produto após concluir a ficha técnica.',
          });
        }
      }
      setDialogAberto(false);
      setForm(formInicial);
      setRendimentoTexto('1');
      setErroRendimento(null);
      setProdutoEditando(null);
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

  const toggleTaxa = (taxaId: string) => {
    setForm(prev => ({
      ...prev,
      taxas_selecionadas: prev.taxas_selecionadas.includes(taxaId)
        ? prev.taxas_selecionadas.filter(id => id !== taxaId)
        : [...prev.taxas_selecionadas, taxaId]
    }));
  };

  const irParaPrecificacao = (produtoId: string, event: React.MouseEvent) => {
    event.stopPropagation();
    navigate(rotaPrecificacaoProduto(produtoId));
  };

  const renderProdutoCard = (produto: ProdutoListItem) => {
    const saude = saudePorProduto.get(produto.id);
    const status = saude ? statusParaBadge(saude) : { label: 'Informação pendente', semantico: 'attention' as StatusSemantico };
    const precisaFicha = saude?.motivosWarning.includes('ficha_tecnica_pendente') ?? false;
    const precoVenda = Number(produto.preco_venda);
    
    return (
      <Card 
        key={produto.id} 
        className={`animate-fade-in cursor-pointer transition-all hover:shadow-md hover:border-primary/50 ${
          saude?.status === 'CRITICAL'
            ? 'border-critical-surface-foreground/30'
            : precisaFicha
              ? 'border-attention-surface-foreground/30'
              : ''
        }`}
        onClick={() => abrirDialogEditar(produto)}
      >
        <CardContent className="pt-4 pb-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0 space-y-2">
              <p className="font-medium truncate">{formatarNomeExibicao(produto.nome)}</p>

              <div className="flex flex-wrap items-center gap-1.5">
                <Badge
                  variant="outline"
                  className={`text-[10px] font-normal whitespace-nowrap ${badgeSemantico.neutral}`}
                >
                  {getTipoProdutoLabel(produto.tipo)}
                </Badge>
                <Badge
                  variant="outline"
                  className={`text-[10px] font-normal whitespace-nowrap ${badgeSemantico[status.semantico]}`}
                >
                  {status.semantico === 'positive' ? '✓ ' : ''}{status.label}
                </Badge>
              </div>

              <div className="pt-0.5" onClick={(e) => e.stopPropagation()}>
                {produto.tipo !== 'preparo' ? (
                  precoVenda > 0 ? (
                    <div className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="text-xs text-muted-foreground">Preço de venda</span>
                        <span className="text-sm font-semibold">{formatarMoeda(precoVenda)}</span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => irParaPrecificacao(produto.id, e)}
                        className="text-xs text-primary hover:text-primary/80 hover:underline inline-flex items-center gap-1 font-medium"
                      >
                        <Pencil size={12} />
                        Revisar na Precificação →
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => irParaPrecificacao(produto.id, e)}
                      className={`w-full text-left rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${badgeSemantico.attention} hover:opacity-90`}
                    >
                      💰 Definir preço de venda →
                    </button>
                  )
                ) : (
                  <span className="text-xs text-muted-foreground">
                    Rendimento: {produto.rendimento} {produto.unidade_rendimento === 'unidade' ? 'un' : produto.unidade_rendimento ?? 'g'}
                  </span>
                )}
              </div>
            </div>

            <div className="flex gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => abrirDialogEditar(produto)}>
                <Pencil size={16} />
              </Button>
              <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => setProdutoExcluir(produto)}>
                <Trash2 size={16} />
              </Button>
            </div>
          </div>

          {precisaFicha && (
            <div className="pt-3 mt-3 border-t border-border" onClick={(e) => e.stopPropagation()}>
              <Button
                variant="outline"
                size="sm"
                className="w-full text-xs border-attention-surface-foreground/40 bg-background text-attention-surface-foreground hover:bg-attention-surface hover:text-attention-surface-foreground"
                onClick={() => navigate('/fichas-tecnicas')}
              >
                <FileText size={14} className="mr-2" />
                Criar ficha técnica
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    );
  };

  if (isLoading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-10 w-40" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-48" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="page-header mb-0">Produtos</h1>
        <Button onClick={abrirDialogNovo}>
          <Plus size={18} className="mr-2" />
          Novo Produto
        </Button>
      </div>

      {isOffline && errorMessage && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-lg border border-critical-surface-foreground/30 bg-background text-sm">
          <div className="flex items-start gap-2 flex-1">
            <AlertTriangle className="h-4 w-4 text-critical-surface-foreground shrink-0 mt-0.5" />
            <p className="text-critical-surface-foreground">{errorMessage}</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            Tentar novamente
          </Button>
        </div>
      )}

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
      ) : (
        <div className="space-y-6">
          <p className="text-sm text-muted-foreground">{resumoGerencial}</p>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground" size={18} />
            <Input
              placeholder="Buscar produto pelo nome..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className="pl-10 bg-background"
            />
          </div>

          {produzidosPorCategoria.doce.length === 0 &&
            produzidosPorCategoria.salgado.length === 0 &&
            produzidosPorCategoria.outros.length === 0 &&
            produtosRevenda.length === 0 &&
            produtosPreparo.length === 0 &&
            buscaAtiva && (
            <div className="text-center py-8 text-muted-foreground">
              <Search size={32} className="mx-auto mb-2 opacity-50" />
              <p>Nenhum produto encontrado para &quot;{busca}&quot;. Tente outro termo.</p>
            </div>
          )}

          {produzidosPorCategoria.doce.length > 0 && (
            <ExpandableProductSection
              className="space-y-4"
              cabecalho={
                <CabecalhoSecaoCatalogo emoji="🍰" titulo="Doces" contador={produzidosPorCategoria.doce.length} />
              }
              itens={produzidosPorCategoria.doce}
              buscaAtiva={buscaAtiva}
              renderItem={renderProdutoCard}
              getItemKey={(produto) => produto.id}
            />
          )}

          {produzidosPorCategoria.salgado.length > 0 && (
            <ExpandableProductSection
              className="space-y-4"
              cabecalho={
                <CabecalhoSecaoCatalogo emoji="🥟" titulo="Salgados" contador={produzidosPorCategoria.salgado.length} />
              }
              itens={produzidosPorCategoria.salgado}
              buscaAtiva={buscaAtiva}
              renderItem={renderProdutoCard}
              getItemKey={(produto) => produto.id}
            />
          )}

          {produtosPreparo.length > 0 && (
            <ExpandableProductSection
              className="space-y-4"
              cabecalho={
                <CabecalhoSecaoCatalogo
                  emoji="🧪"
                  titulo="Insumos Produzidos"
                  contador={produtosPreparo.length}
                  rotuloContador="itens"
                />
              }
              itens={produtosPreparo}
              buscaAtiva={buscaAtiva}
              renderItem={renderProdutoCard}
              getItemKey={(produto) => produto.id}
            />
          )}

          {produtosRevenda.length > 0 && (
            <ExpandableProductSection
              className="space-y-4"
              cabecalho={
                <CabecalhoSecaoCatalogo
                  emoji="🛒"
                  titulo="Produtos para Revenda"
                  contador={produtosRevenda.length}
                />
              }
              itens={produtosRevenda}
              buscaAtiva={buscaAtiva}
              renderItem={renderProdutoCard}
              getItemKey={(produto) => produto.id}
            />
          )}

          {produzidosPorCategoria.outros.length > 0 && (
            <ExpandableProductSection
              className="space-y-4"
              cabecalho={
                <CabecalhoSecaoCatalogo emoji="📦" titulo="Outros" contador={produzidosPorCategoria.outros.length} />
              }
              itens={produzidosPorCategoria.outros}
              buscaAtiva={buscaAtiva}
              renderItem={renderProdutoCard}
              getItemKey={(produto) => produto.id}
            />
          )}
        </div>
      )}

      {/* Dialog de Cadastro/Edição - SEM tempo de produção */}
      <Dialog open={dialogAberto} onOpenChange={setDialogAberto}>
        <DialogContent className="sm:max-w-lg bg-card max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {produtoEditando ? 'Editar Produto' : 'Novo Produto'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label className="input-label">Nome do Produto</Label>
              <Input
                placeholder="Ex: Açaí 500ml"
                value={form.nome}
                onChange={(e) => setForm({ ...form, nome: e.target.value })}
                className="bg-background"
              />
            </div>
            
            <div>
              <Label className="input-label">Tipo de Produto</Label>
              <RadioGroup 
                value={form.tipo} 
                onValueChange={(value: TipoProduto) => handleTipoChange(value)}
                className="mt-2 space-y-2"
              >
                <div className="flex items-start space-x-3 p-3 rounded-lg border bg-background">
                  <RadioGroupItem value="unitario" id="unitario" />
                  <div className="flex-1">
                    <Label htmlFor="unitario" className="cursor-pointer font-medium">Produzido unitário</Label>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Ideal para produtos vendidos por unidade (ex.: potes, fatias, porções individuais).
                    </p>
                  </div>
                </div>
                <div className="flex items-start space-x-3 p-3 rounded-lg border bg-background">
                  <RadioGroupItem value="receita" id="receita" />
                  <div className="flex-1">
                    <Label htmlFor="receita" className="cursor-pointer font-medium">Produzido por receita (lote)</Label>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Você produz uma receita inteira que rende várias unidades (ex.: um bolo inteiro vendido em fatias).
                    </p>
                  </div>
                </div>
                <div className="flex items-start space-x-3 p-3 rounded-lg border bg-background">
                  <RadioGroupItem value="preparo" id="preparo" />
                  <div className="flex-1">
                    <Label htmlFor="preparo" className="cursor-pointer font-medium">Insumo Produzido</Label>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Preparações produzidas internamente e reutilizadas em outras fichas técnicas (ex.: brigadeiro, ganache, caldas).
                    </p>
                  </div>
                </div>
                <div className="flex items-start space-x-3 p-3 rounded-lg border bg-background">
                  <RadioGroupItem value="revenda" id="revenda" />
                  <div className="flex-1">
                    <Label htmlFor="revenda" className="cursor-pointer font-medium">Comprado para revenda</Label>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Produtos prontos que você apenas revende (ex.: bebidas, salgados prontos).
                    </p>
                    <p className="text-xs font-medium text-foreground mt-1.5">
                      Você apenas compra e revende este produto. Não é necessário criar ficha técnica.
                    </p>
                  </div>
                </div>
              </RadioGroup>
            </div>

            {form.tipo !== 'revenda' && form.tipo !== 'preparo' && (
              <div>
                <Label className="input-label">Categoria</Label>
                <Select 
                  value={form.categoria || ''} 
                  onValueChange={(value: string) => setForm({ ...form, categoria: value as CategoriaProduto })}
                >
                  <SelectTrigger className="bg-background">
                    <SelectValue placeholder="Ajuda a separar relatórios entre doce e salgado" />
                  </SelectTrigger>
                  <SelectContent className="bg-popover border shadow-lg">
                    <SelectItem value="doce">🍰 Doce</SelectItem>
                    <SelectItem value="salgado">🧀 Salgado</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-muted-foreground mt-1">
                  Esta categoria será utilizada para organizar seus produtos e gerar análises nos relatórios.
                </p>
              </div>
            )}

            {form.tipo === 'preparo' && (
              <div className="space-y-3">
                <div>
                  <Label className="input-label">Quanto este insumo produzido rende?</Label>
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
                    Depois de montar a ficha técnica do insumo produzido, o sistema calculará o custo por {form.unidade_rendimento === 'unidade' ? 'unidade' : form.unidade_rendimento}.
                  </p>
                </div>
              </div>
            )}

            {form.tipo === 'receita' && (
              <div>
                <Label className="input-label">Quantas unidades essa receita rende?</Label>
                <Input
                  type="number"
                  placeholder="Ex: 10 (um bolo que vira 10 fatias)"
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
            )}

            {form.tipo === 'revenda' && (
              <div>
                <Label className="input-label">Quanto você paga por unidade?</Label>
                <InputMoeda
                  value={form.custo_compra || 0}
                  onChange={(valor) => setForm({ ...form, custo_compra: valor })}
                  placeholder="Ex.: R$ 3,50"
                  className="bg-background"
                />
                <p className="text-[11px] text-muted-foreground mt-1">
                  Informe quanto você paga em cada unidade vendida (ex.: 1 lata, 1 garrafa).
                </p>
              </div>
            )}

            {form.tipo !== 'preparo' && (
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
                  Depois de concluir a ficha técnica, o CustoCerto poderá sugerir um preço de venda e permitir
                  simulações na tela de Precificar Produto.
                </p>
              </div>
            </div>
            )}

            {form.tipo !== 'preparo' && taxasPercentuais.length > 0 && (
              <div>
                <Label className="input-label">Taxas aplicáveis</Label>
                <div className="space-y-2 mt-2">
                  {taxasPercentuais.map((taxa) => (
                    <div key={taxa.id} className="flex items-center space-x-2">
                      <Checkbox
                        id={taxa.id}
                        checked={form.taxas_selecionadas.includes(taxa.id)}
                        onCheckedChange={() => toggleTaxa(taxa.id)}
                      />
                      <Label htmlFor={taxa.id} className="cursor-pointer text-sm">
                        {taxa.nome} ({taxa.valor}%)
                      </Label>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogAberto(false)}>
              <X size={16} className="mr-2" />
              Cancelar
            </Button>
            <Button
              onClick={salvar}
              disabled={!form.nome.trim() || adicionando || atualizando || salvando || removendo}
            >
              <Save size={16} className="mr-2" />
              {salvando || adicionando || atualizando
                ? 'Salvando...'
                : produtoEditando
                  ? 'Salvar'
                  : 'Adicionar'}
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

      <Dialog open={modalPreparoAberto} onOpenChange={setModalPreparoAberto}>
        <DialogContent className="sm:max-w-md bg-card">
          <DialogHeader>
            <DialogTitle>O que é um Insumo Produzido?</DialogTitle>
            <DialogDescription asChild>
              <div className="space-y-3 text-sm text-muted-foreground pt-2">
                <p>
                  Insumos produzidos são preparações feitas internamente em maior quantidade e utilizadas na fabricação de outros produtos.
                </p>
                <p className="font-medium text-foreground">Exemplos:</p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Brigadeiro</li>
                  <li>Chantininho</li>
                  <li>Ganache</li>
                  <li>Caldas</li>
                  <li>Molhos</li>
                  <li>Cremes</li>
                  <li>Massas</li>
                  <li>Frango desfiado</li>
                  <li>Carne temperada</li>
                </ul>
                <p>
                  Depois de cadastrar um insumo produzido, ele poderá ser reutilizado em diversas fichas técnicas apenas informando a quantidade utilizada.
                </p>
              </div>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={() => setModalPreparoAberto(false)}>Entendi</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
