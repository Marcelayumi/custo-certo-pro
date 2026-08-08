import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Pencil, Trash2, Carrot, Package, Save, X, Search, ChevronDown, ChevronUp, Upload, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import {
  useInsumos,
  isEmbalagemInsumo,
  nomeFormularioInsumo,
} from '@/hooks/useInsumos';
import { useBulkSelection } from '@/hooks/useBulkSelection';
import { BulkDeleteConfirmDialog, BulkDeleteResultDialog } from '@/components/bulkDelete/BulkDeleteDialogs';
import { BulkSelectionToolbar } from '@/components/bulkDelete/BulkSelectionToolbar';
import { Checkbox } from '@/components/ui/checkbox';
import { bulkDeleteInsumos } from '@/lib/bulkDelete/api';
import { isBulkDeleteEnabled } from '@/lib/bulkDelete/flag';
import { mensagemFeedbackBulkDelete } from '@/lib/bulkDelete/particionarExclusao';
import type { BulkDeleteItemResult } from '@/lib/bulkDelete/tipos';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageLoadingSkeleton } from '@/components/ui/PageLoadingSkeleton';
import { BannerErro } from '@/components/ui/BannerErro';
import { InputMoeda } from '@/components/ui/InputMoeda';
import { formatarMoeda, formatarCustoUnitario, getUnidadeLabel, getUnidadeAbreviada, formatarNomeExibicao } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import {
  formularioCompraValido,
  formatarQuantidadeEmbalagem,
  formatarQuantidadeCompraCard,
  montarPayloadQuantidadeCompra,
  quantidadeParaFormulario,
  UNIDADES_COMPRA_INGREDIENTE,
  type UnidadeCompra,
} from '@/lib/insumos/compraInsumo';
import type { InsumoListItem } from '@/lib/api/insumoMappers';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { BadgeStatusAtualizacaoInsumo } from '@/components/ingredientes/BadgeStatusAtualizacaoInsumo';
import { IngredienteSalvoConfirmacaoModal } from '@/components/ingredientes/IngredienteSalvoConfirmacaoModal';
import { ControleListaInsumosExpansivel } from '@/components/ui/ControleListaInsumosExpansivel';
import { useListaProdutosExpansivel } from '@/hooks/useListaProdutosExpansivel';
import { formatarUltimaAtualizacaoRelativa } from '@/lib/insumos/statusAtualizacaoInsumo';
import { PASSO_LISTA_INGREDIENTES } from '@/lib/ui/listaProgressiva';

/** Destaque de importação para quem ainda tem poucos cadastros. */
const LIMITE_DESTAQUE_IMPORTACAO = 20;

type CategoriaIngrediente = 'ingrediente' | 'embalagem';

interface FormIngrediente {
  nome: string;
  custo_embalagem: number;
  quantidade_embalagem: number;
  unidade_compra: UnidadeCompra;
  categoria: CategoriaIngrediente;
}

const formInicial: FormIngrediente = {
  nome: '',
  custo_embalagem: 0,
  quantidade_embalagem: 0,
  unidade_compra: 'g',
  categoria: 'ingrediente',
};

function parseNumeroInput(valor: string): number {
  const numero = Number(valor);
  return Number.isFinite(numero) ? numero : 0;
}

export default function Ingredientes() {
  const navigate = useNavigate();
  const {
    insumos: ingredientes,
    isLoading,
    adicionarAsync,
    atualizar,
    remover,
    adicionando,
    atualizando,
    isOffline: insumosOffline,
    errorMessage: insumosErrorMessage,
    refetch: refetchInsumos,
  } = useInsumos();
  const [confirmacaoIngredienteAberta, setConfirmacaoIngredienteAberta] = useState(false);
  const [dialogAberto, setDialogAberto] = useState(false);
  const [ingredienteEditando, setIngredienteEditando] = useState<InsumoListItem | null>(null);
  const [ingredienteExcluir, setIngredienteExcluir] = useState<InsumoListItem | null>(null);
  const [form, setForm] = useState<FormIngrediente>(formInicial);
  const [busca, setBusca] = useState('');
  const [expandidoId, setExpandidoId] = useState<string | null>(null);
  const [abaAtiva, setAbaAtiva] = useState<string>('ingredientes');
  const bulkEnabled = isBulkDeleteEnabled();
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);
  const [bulkExcluindo, setBulkExcluindo] = useState(false);
  const [bulkResultado, setBulkResultado] = useState<{
    excluidos: number;
    falhas: BulkDeleteItemResult[];
  } | null>(null);

  const abrirCentralImportacao = () => {
    navigate('/importacao');
  };
  const { listaIngredientes, listaEmbalagens } = useMemo(() => {
    const termo = busca.toLowerCase().trim();
    const filtrados = termo
      ? ingredientes.filter((ing) => ing.nome.toLowerCase().includes(termo))
      : ingredientes;

    return {
      listaIngredientes: filtrados.filter((i) => !isEmbalagemInsumo(i)),
      listaEmbalagens: filtrados.filter((i) => isEmbalagemInsumo(i)),
    };
  }, [ingredientes, busca]);

  const idsElegiveisBulk = useMemo(
    () =>
      (abaAtiva === 'embalagens' ? listaEmbalagens : listaIngredientes).map((i) => i.id),
    [abaAtiva, listaEmbalagens, listaIngredientes],
  );

  const buscaAtiva = busca.trim().length > 0;
  const opcoesListaInsumos = useMemo(
    () => ({
      quantidadeInicial: PASSO_LISTA_INGREDIENTES,
      incremento: PASSO_LISTA_INGREDIENTES,
    }),
    [],
  );
  const {
    listaProgressiva: listaIngredientesProgressiva,
    expandir: expandirIngredientes,
    recolher: recolherIngredientes,
  } = useListaProdutosExpansivel(listaIngredientes, buscaAtiva, opcoesListaInsumos);
  const {
    listaProgressiva: listaEmbalagensProgressiva,
    expandir: expandirEmbalagens,
    recolher: recolherEmbalagens,
  } = useListaProdutosExpansivel(listaEmbalagens, buscaAtiva, opcoesListaInsumos);

  const idsVisiveisBulk = useMemo(
    () =>
      (abaAtiva === 'embalagens'
        ? listaEmbalagensProgressiva.itens
        : listaIngredientesProgressiva.itens
      ).map((i) => i.id),
    [abaAtiva, listaEmbalagensProgressiva.itens, listaIngredientesProgressiva.itens],
  );

  const bulk = useBulkSelection(idsElegiveisBulk, idsVisiveisBulk);

  const abrirDialogNovo = (categoria: CategoriaIngrediente = 'ingrediente') => {
    setIngredienteEditando(null);
    setForm({
      ...formInicial,
      categoria,
      unidade_compra: categoria === 'embalagem' ? 'unidade' : 'g',
    });
    setDialogAberto(true);
  };

  const abrirDialogEditar = (ingrediente: InsumoListItem) => {
    setIngredienteEditando(ingrediente);
    const isEmbalagem = isEmbalagemInsumo(ingrediente);
    const quantidadeForm = quantidadeParaFormulario(
      Number(ingrediente.quantidade_embalagem),
      ingrediente.unidade_base,
    );
    setForm({
      nome: nomeFormularioInsumo(ingrediente.nome),
      custo_embalagem: Number(ingrediente.custo_embalagem),
      quantidade_embalagem: quantidadeForm.quantidadeEmbalagem,
      unidade_compra: quantidadeForm.unidadeCompra,
      categoria: isEmbalagem ? 'embalagem' : 'ingrediente',
    });
    setDialogAberto(true);
  };

  const salvar = async () => {
    if (!form.nome.trim() || !formularioCompraValido(form.quantidade_embalagem)) return;

    const { quantidade_embalagem, unidade_base } = montarPayloadQuantidadeCompra({
      quantidadeEmbalagem: form.quantidade_embalagem,
      unidadeCompra: form.unidade_compra,
      categoria: form.categoria,
    });

    const payload = {
      nome: form.nome.trim(),
      unidade_base,
      custo_embalagem: form.custo_embalagem,
      quantidade_embalagem,
      categoria: form.categoria,
    };

    if (ingredienteEditando) {
      atualizar({
        id: ingredienteEditando.id,
        ...payload,
        ...( 'version' in ingredienteEditando
          ? {
              version: (ingredienteEditando as { version?: number | null }).version,
              ativo: (ingredienteEditando as { ativo?: boolean }).ativo ?? true,
            }
          : {}),
      });
      setDialogAberto(false);
      setForm(formInicial);
      return;
    }

    try {
      await adicionarAsync(payload);
      setDialogAberto(false);
      setForm(formInicial);
      if (form.categoria === 'ingrediente') {
        setConfirmacaoIngredienteAberta(true);
      }
    } catch {
      /* toast no hook */
    }
  };

  const handleCadastrarOutroIngrediente = () => {
    setConfirmacaoIngredienteAberta(false);
    abrirDialogNovo('ingrediente');
  };

  const handleFecharConfirmacaoIngrediente = () => {
    setConfirmacaoIngredienteAberta(false);
  };

  const confirmarExclusao = () => {
    if (ingredienteExcluir) {
      remover(ingredienteExcluir.id);
      setIngredienteExcluir(null);
    }
  };

  const executarBulkDelete = async () => {
    if (bulk.idsSelecionados.length === 0) return;
    setBulkExcluindo(true);
    try {
      const res = await bulkDeleteInsumos({ ids: bulk.idsSelecionados });
      await refetchInsumos();
      setBulkConfirmOpen(false);
      bulk.cancelar();
      setBulkResultado({
        excluidos: res.excluidos,
        falhas: res.itens.filter((i) => !i.excluido),
      });
      toast.success(
        mensagemFeedbackBulkDelete(
          res.excluidos,
          res.falhas,
          abaAtiva === 'embalagens' ? 'embalagem' : 'ingrediente',
        ),
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não foi possível excluir em massa.');
    } finally {
      setBulkExcluindo(false);
    }
  };

  const payloadQuantidade = useMemo(
    () =>
      montarPayloadQuantidadeCompra({
        quantidadeEmbalagem: form.quantidade_embalagem,
        unidadeCompra: form.unidade_compra,
        categoria: form.categoria,
      }),
    [form.quantidade_embalagem, form.unidade_compra, form.categoria],
  );

  const custoUnitarioPreview =
    payloadQuantidade.quantidade_embalagem > 0
      ? form.custo_embalagem / payloadQuantidade.quantidade_embalagem
      : 0;

  const formularioValido = form.nome.trim() && formularioCompraValido(form.quantidade_embalagem);
  const formularioEmBranco =
    !form.nome.trim() && form.custo_embalagem === 0 && !(form.quantidade_embalagem > 0);

  const nomeExibicao = (ing: InsumoListItem) => {
    if (!ing.nome?.trim()) return '';
    return formatarNomeExibicao(nomeFormularioInsumo(ing.nome));
  };

  const renderCard = (ingrediente: InsumoListItem) => {
    const isExpandido = expandidoId === ingrediente.id;
    const quantidadeCompra = formatarQuantidadeCompraCard(
      Number(ingrediente.quantidade_embalagem),
      ingrediente.unidade_base,
    );
    const selecionado = bulk.selecionados.has(ingrediente.id);
    return (
      <Card 
        key={ingrediente.id} 
        className={cn(
          'animate-fade-in cursor-pointer transition-all hover:shadow-md hover:border-primary/40',
          bulk.modoSelecao &&
            bulk.selecionados.has(ingrediente.id) &&
            'ring-2 ring-primary/60 border-primary/50',
        )}
        onClick={() => {
          if (bulk.modoSelecao) {
            bulk.toggle(ingrediente.id);
            return;
          }
          setExpandidoId(isExpandido ? null : ingrediente.id);
        }}
      >
        <CardContent className="pt-4 pb-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              {bulkEnabled && bulk.modoSelecao ? (
                <div
                  className="shrink-0"
                  onClick={(e) => e.stopPropagation()}
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  <Checkbox
                    checked={selecionado}
                    onCheckedChange={() => bulk.toggle(ingrediente.id)}
                    aria-label={`Selecionar ${nomeExibicao(ingrediente)}`}
                  />
                </div>
              ) : null}
              <div className="min-w-0">
              <p className="font-medium truncate">{nomeExibicao(ingrediente)}</p>
              {quantidadeCompra && (
                <p className="text-xs text-foreground/80">{quantidadeCompra}</p>
              )}
              <p className="text-[11px] text-muted-foreground">
                {getUnidadeAbreviada(ingrediente.unidade_base)} • {formatarCustoUnitario(Number(ingrediente.custo_unitario))}
              </p>
              </div>
            </div>
            <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
              {!bulk.modoSelecao ? (
                <>
              <button
                type="button"
                className="h-8 w-8 flex items-center justify-center rounded-md text-muted-foreground hover:bg-muted transition-colors"
                onClick={(e) => {
                  e.stopPropagation();
                  setExpandidoId(isExpandido ? null : ingrediente.id);
                }}
                aria-label={isExpandido ? 'Recolher detalhes' : 'Expandir detalhes'}
              >
                {isExpandido ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </button>
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => abrirDialogEditar(ingrediente)}>
                <Pencil size={16} />
              </Button>
              <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => setIngredienteExcluir(ingrediente)}>
                <Trash2 size={16} />
              </Button>
                </>
              ) : null}
            </div>
          </div>

          {isExpandido && (
            <div className="space-y-2 pt-3 mt-3 border-t border-border animate-fade-in text-sm">
              <div className="flex justify-between items-center gap-2">
                <span className="text-muted-foreground">Custo por {getUnidadeAbreviada(ingrediente.unidade_base)}</span>
                <span className="font-semibold text-primary">{formatarCustoUnitario(Number(ingrediente.custo_unitario))}</span>
              </div>
              <div className="flex justify-between items-center gap-2">
                <span className="text-muted-foreground">Utilizado nas receitas</span>
                <span className="font-medium">{getUnidadeLabel(ingrediente.unidade_base)}</span>
              </div>
              <div className="flex justify-between items-center gap-2">
                <span className="text-muted-foreground">Preço da embalagem</span>
                <span className="font-medium">{formatarMoeda(Number(ingrediente.custo_embalagem))}</span>
              </div>
              <div className="flex justify-between items-center gap-2">
                <span className="text-muted-foreground">Quantidade da embalagem</span>
                <span className="font-medium">
                  {formatarQuantidadeEmbalagem(
                    Number(ingrediente.quantidade_embalagem),
                    ingrediente.unidade_base,
                  )}
                </span>
              </div>
              <div className="flex justify-between items-center gap-2 pt-1">
                <span className="text-xs text-muted-foreground">Última atualização</span>
                <span className="text-xs text-muted-foreground">
                  {formatarUltimaAtualizacaoRelativa(ingrediente.updated_at)}
                </span>
              </div>
              <BadgeStatusAtualizacaoInsumo updatedAt={ingrediente.updated_at} />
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
      <PageHeader titulo="Ingredientes e Embalagens" />

      {insumosOffline && insumosErrorMessage && (
        <BannerErro
          mensagem={insumosErrorMessage}
          onRetry={() => refetchInsumos()}
          retryLabel="Recarregar"
        />
      )}

      {ingredientes.length === 0 ? (
        <div className="space-y-4">
          <div className="flex flex-col items-stretch gap-2 sm:items-end">
            <div className="flex flex-wrap gap-2 sm:justify-end">
              <Button type="button" variant="outline" onClick={abrirCentralImportacao}>
                <Upload size={16} className="mr-2" />
                Importar Planilha
              </Button>
              <Button type="button" onClick={() => abrirDialogNovo('ingrediente')}>
                <Plus size={18} className="mr-2" />
                Novo Ingrediente
              </Button>
            </div>
            <p className="text-xs text-muted-foreground sm:text-right">
              A IA organiza sua planilha automaticamente.
            </p>
          </div>
          <EmptyState
            icon={Carrot}
            titulo="Nenhum ingrediente cadastrado ainda"
            descricao="Cadastre manualmente ou importe sua planilha para começar mais rápido."
            acao={{
              label: 'Cadastrar primeiro ingrediente',
              onClick: () => abrirDialogNovo('ingrediente'),
            }}
          />
        </div>
      ) : (
        <div className="space-y-4">
          {ingredientes.length < LIMITE_DESTAQUE_IMPORTACAO ? (
            <div className="flex flex-col gap-3 rounded-lg border border-attention-surface-foreground/30 bg-attention-surface/40 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex gap-3 min-w-0">
                <Sparkles
                  size={18}
                  className="mt-0.5 shrink-0 text-attention-surface-foreground"
                  aria-hidden
                />
                <div className="min-w-0 space-y-0.5">
                  <p className="text-sm font-medium text-foreground">
                    Vai cadastrar muitos ingredientes?
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Importe uma planilha do Excel e economize tempo.
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="shrink-0"
                onClick={abrirCentralImportacao}
              >
                <Upload size={14} className="mr-1.5" />
                Importar Planilha
              </Button>
            </div>
          ) : null}

          {/* Campo de busca */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground" size={18} />
            <Input
              placeholder={abaAtiva === 'embalagens' ? 'Buscar embalagem...' : 'Buscar ingrediente...'}
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className="pl-10 bg-background"
            />
          </div>

          <Tabs
            value={abaAtiva}
            onValueChange={(v) => {
              setAbaAtiva(v);
              bulk.cancelar();
            }}
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <TabsList>
                <TabsTrigger value="ingredientes" className="gap-1.5">
                  <Carrot size={16} strokeWidth={1.75} aria-hidden />
                  Ingredientes
                  <Badge variant="outline" className="ml-2">{listaIngredientes.length}</Badge>
                </TabsTrigger>
                <TabsTrigger value="embalagens" className="gap-1.5">
                  <Package size={16} strokeWidth={1.75} aria-hidden />
                  Embalagens
                  <Badge variant="outline" className="ml-2">{listaEmbalagens.length}</Badge>
                </TabsTrigger>
              </TabsList>
              <div className="flex flex-col gap-1 sm:items-end">
                <div className="flex flex-wrap gap-2">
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
                  <Button
                    type="button"
                    variant="outline"
                    onClick={abrirCentralImportacao}
                  >
                    <Upload size={16} className="mr-2" />
                    Importar Planilha
                  </Button>
                  <Button
                    onClick={() =>
                      abrirDialogNovo(abaAtiva === 'embalagens' ? 'embalagem' : 'ingrediente')
                    }
                  >
                    <Plus size={18} className="mr-2" />
                    {abaAtiva === 'embalagens' ? 'Nova Embalagem' : 'Novo Ingrediente'}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground sm:text-right">
                  A IA organiza sua planilha automaticamente.
                </p>
              </div>
            </div>

            {bulkEnabled && bulk.modoSelecao ? (
              <div className="mt-3">
                <BulkSelectionToolbar
                  quantidade={bulk.quantidade}
                  totalVisiveis={bulk.totalVisiveis}
                  rotuloItens={abaAtiva === 'embalagens' ? 'embalagens' : 'ingredientes'}
                  excluindo={bulkExcluindo}
                  onSelecionarTodosVisiveis={bulk.selecionarTodosVisiveis}
                  onLimparSelecao={bulk.desmarcarTodos}
                  onExcluir={() => setBulkConfirmOpen(true)}
                  onCancelar={bulk.cancelar}
                />
              </div>
            ) : null}
            
            <TabsContent value="ingredientes">
              {listaIngredientes.length === 0 ? (
                <EmptyState
                  variant="inline"
                  icon={busca ? Search : Carrot}
                  titulo={busca ? 'Nenhum ingrediente encontrado' : 'Nenhum ingrediente cadastrado'}
                  descricao={
                    busca
                      ? 'Tente outro termo ou limpe o campo de busca.'
                      : 'Cadastre seu primeiro ingrediente para começar a montar as fichas técnicas.'
                  }
                  acao={
                    busca
                      ? undefined
                      : {
                          label: 'Cadastrar primeiro ingrediente',
                          onClick: () => abrirDialogNovo('ingrediente'),
                        }
                  }
                />
              ) : (
                <div className="space-y-2">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {listaIngredientesProgressiva.itens.map(renderCard)}
                  </div>
                  <ControleListaInsumosExpansivel
                    lista={listaIngredientesProgressiva}
                    tipo="ingredientes"
                    onExpandir={expandirIngredientes}
                    onRecolher={recolherIngredientes}
                  />
                </div>
              )}
            </TabsContent>
            
            <TabsContent value="embalagens">
              {listaEmbalagens.length === 0 ? (
                <EmptyState
                  variant="inline"
                  icon={busca ? Search : Package}
                  titulo={busca ? 'Nenhuma embalagem encontrada' : 'Nenhuma embalagem cadastrada'}
                  descricao={
                    busca
                      ? 'Tente outro termo ou limpe o campo de busca.'
                      : 'Cadastre suas embalagens para incluir o custo correto nas fichas técnicas.'
                  }
                  acao={
                    busca
                      ? undefined
                      : {
                          label: 'Cadastrar embalagem',
                          onClick: () => abrirDialogNovo('embalagem'),
                        }
                  }
                />
              ) : (
                <div className="space-y-2">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {listaEmbalagensProgressiva.itens.map(renderCard)}
                  </div>
                  <ControleListaInsumosExpansivel
                    lista={listaEmbalagensProgressiva}
                    tipo="embalagens"
                    onExpandir={expandirEmbalagens}
                    onRecolher={recolherEmbalagens}
                  />
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>
      )}

      {/* Dialog de Cadastro/Edição */}
      <Dialog open={dialogAberto} onOpenChange={setDialogAberto}>
        <DialogContent className="sm:max-w-md bg-card">
          <DialogHeader>
            <DialogTitle>
              {ingredienteEditando 
                ? `Editar ${form.categoria === 'embalagem' ? 'Embalagem' : 'Ingrediente'}` 
                : `${form.categoria === 'embalagem' ? 'Nova Embalagem' : 'Novo Ingrediente'}`}
            </DialogTitle>
            <DialogDescription>
              {form.categoria === 'embalagem'
                ? 'Informe exatamente os dados da embalagem adquirida.'
                : 'Informe exatamente os dados da embalagem comprada.'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label className="input-label">
                {form.categoria === 'embalagem' ? 'Nome da embalagem' : 'Nome do ingrediente'}
              </Label>
              <Input
                placeholder={
                  form.categoria === 'embalagem'
                    ? 'Ex.: Copo 300 ml, Pote 500 ml, Sacola kraft'
                    : 'Ex.: Farinha de trigo'
                }
                value={form.nome}
                onChange={(e) => setForm({ ...form, nome: e.target.value })}
                className="bg-background"
              />
            </div>
            <div>
              <Label className="input-label">Preço da embalagem</Label>
              <InputMoeda
                value={form.custo_embalagem}
                onChange={(valor) => setForm({ ...form, custo_embalagem: valor })}
                placeholder="Ex.: R$ 28,90"
                className="bg-background"
              />
            </div>
            <div className="space-y-2">
              <Label className="input-label">Quantidade da embalagem</Label>
              <div className="flex gap-2">
                <Input
                  type="number"
                  placeholder="Ex.: 1000"
                  value={form.quantidade_embalagem || ''}
                  onChange={(e) =>
                    setForm({ ...form, quantidade_embalagem: parseNumeroInput(e.target.value) })
                  }
                  className="bg-background flex-1"
                  min={0}
                  step="any"
                />
                {form.categoria === 'ingrediente' ? (
                  <Select
                    value={form.unidade_compra}
                    onValueChange={(value: UnidadeCompra) =>
                      setForm({ ...form, unidade_compra: value })
                    }
                  >
                    <SelectTrigger className="bg-background w-36 min-w-36 shrink-0">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-popover border shadow-lg">
                      {UNIDADES_COMPRA_INGREDIENTE.map((unidade) => (
                        <SelectItem key={unidade.valor} value={unidade.valor}>
                          {unidade.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <div className="flex h-10 w-36 min-w-36 shrink-0 items-center justify-center rounded-md border bg-muted/40 text-sm text-muted-foreground">
                    un
                  </div>
                )}
              </div>
              {formularioEmBranco && (
                <div className="text-[11px] leading-relaxed text-muted-foreground/60 space-y-0.5 pt-1 select-none pointer-events-none">
                  <p className="font-medium text-muted-foreground/70">Exemplo</p>
                  {form.categoria === 'embalagem' ? (
                    <>
                      <p>Copo 300 ml</p>
                      <p>Caixa com 50 un</p>
                      <p>Preço: R$ 18,90</p>
                    </>
                  ) : (
                    <>
                      <p>Farinha de trigo</p>
                      <p>Pacote 5 kg</p>
                      <p>Preço: R$ 24,90</p>
                    </>
                  )}
                </div>
              )}
            </div>
            {payloadQuantidade.quantidade_embalagem > 0 && (
              <div className="rounded-lg border border-neutral-surface-foreground/20 bg-neutral-surface p-3">
                <p className="text-xs text-muted-foreground">Custo calculado</p>
                <p className="text-lg font-bold mt-0.5 tabular-nums tracking-tight text-neutral-surface-foreground">
                  {formatarCustoUnitario(custoUnitarioPreview)}
                  <span className="ml-1.5 text-sm font-medium text-muted-foreground">
                    por {getUnidadeAbreviada(payloadQuantidade.unidade_base)}
                  </span>
                </p>
              </div>
            )}
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDialogAberto(false)}>
              <X size={16} className="mr-2" />
              Cancelar
            </Button>
            <Button
              className="min-w-[8.5rem]"
              onClick={salvar}
              disabled={!formularioValido || adicionando || atualizando}
            >
              <Save size={16} className="mr-2" />
              {adicionando || atualizando ? 'Salvando...' : ingredienteEditando ? 'Salvar' : 'Cadastrar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog de Exclusão */}
      <AlertDialog open={!!ingredienteExcluir} onOpenChange={() => setIngredienteExcluir(null)}>
        <AlertDialogContent className="bg-card">
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir {ingredienteExcluir?.nome.startsWith('[EMB]') ? 'embalagem' : 'ingrediente'}?</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir "{ingredienteExcluir ? nomeExibicao(ingredienteExcluir) : ''}"? 
              Esta ação não pode ser desfeita. Se está sendo usado em alguma ficha técnica, a exclusão será bloqueada.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmarExclusao} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <IngredienteSalvoConfirmacaoModal
        aberto={confirmacaoIngredienteAberta}
        onAbertoChange={setConfirmacaoIngredienteAberta}
        onCadastrarOutro={handleCadastrarOutroIngrediente}
        onFechar={handleFecharConfirmacaoIngrediente}
      />

      {bulkEnabled ? (
        <>
          <BulkDeleteConfirmDialog
            aberto={bulkConfirmOpen}
            onAbertoChange={setBulkConfirmOpen}
            titulo={`Excluir ${bulk.quantidade} ${
              abaAtiva === 'embalagens'
                ? bulk.quantidade === 1
                  ? 'embalagem'
                  : 'embalagens'
                : bulk.quantidade === 1
                  ? 'ingrediente'
                  : 'ingredientes'
            }?`}
            descricao={
              <>
                <p>
                  Você selecionou {bulk.quantidade}{' '}
                  {abaAtiva === 'embalagens'
                    ? bulk.quantidade === 1
                      ? 'embalagem'
                      : 'embalagens'
                    : bulk.quantidade === 1
                      ? 'ingrediente'
                      : 'ingredientes'}
                  . Esta ação não poderá ser desfeita.
                </p>
                <p>
                  Itens em uso em fichas técnicas não serão excluídos — o sistema avisará quais
                  ficaram bloqueados.
                </p>
              </>
            }
            rotuloConfirmar={`Excluir ${bulk.quantidade} ${
              abaAtiva === 'embalagens'
                ? bulk.quantidade === 1
                  ? 'embalagem'
                  : 'embalagens'
                : bulk.quantidade === 1
                  ? 'ingrediente'
                  : 'ingredientes'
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
