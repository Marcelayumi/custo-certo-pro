import { useState, useMemo } from 'react';
import { Plus, Pencil, Trash2, Carrot, Save, X, Search, ChevronDown, ChevronUp, AlertTriangle } from 'lucide-react';
import {
  useInsumos,
  isEmbalagemInsumo,
  nomeFormularioInsumo,
} from '@/hooks/useInsumos';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { EmptyState } from '@/components/ui/EmptyState';
import { InputMoeda } from '@/components/ui/InputMoeda';
import { formatarMoeda, formatarCustoUnitario, getUnidadeLabel, getUnidadeAbreviada, formatarNomeExibicao } from '@/lib/formatters';
import {
  formularioCompraValido,
  formatarQuantidadeEmbalagem,
  montarPayloadQuantidadeCompra,
  quantidadeParaFormulario,
  UNIDADES_COMPRA_INGREDIENTE,
  type UnidadeCompra,
} from '@/lib/insumos/compraInsumo';
import type { Ingrediente } from '@/types';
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
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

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
  const {
    insumos: ingredientes,
    isLoading,
    adicionar,
    atualizar,
    remover,
    adicionando,
    atualizando,
    isOffline: insumosOffline,
    errorMessage: insumosErrorMessage,
    refetch: refetchInsumos,
  } = useInsumos();
  const [dialogAberto, setDialogAberto] = useState(false);
  const [ingredienteEditando, setIngredienteEditando] = useState<Ingrediente | null>(null);
  const [ingredienteExcluir, setIngredienteExcluir] = useState<Ingrediente | null>(null);
  const [form, setForm] = useState<FormIngrediente>(formInicial);
  const [busca, setBusca] = useState('');
  const [expandidoId, setExpandidoId] = useState<string | null>(null);
  const [abaAtiva, setAbaAtiva] = useState<string>('ingredientes');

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

  const abrirDialogNovo = (categoria: CategoriaIngrediente = 'ingrediente') => {
    setIngredienteEditando(null);
    setForm({
      ...formInicial,
      categoria,
      unidade_compra: categoria === 'embalagem' ? 'unidade' : 'g',
    });
    setDialogAberto(true);
  };

  const abrirDialogEditar = (ingrediente: Ingrediente) => {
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

  const salvar = () => {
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
    } else {
      adicionar(payload);
    }
    setDialogAberto(false);
    setForm(formInicial);
  };

  const confirmarExclusao = () => {
    if (ingredienteExcluir) {
      remover(ingredienteExcluir.id);
      setIngredienteExcluir(null);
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

  const nomeExibicao = (ing: Ingrediente) => {
    if (!ing.nome?.trim()) return '';
    return formatarNomeExibicao(nomeFormularioInsumo(ing.nome));
  };

  const renderCard = (ingrediente: Ingrediente) => {
    const isExpandido = expandidoId === ingrediente.id;
    return (
      <Card 
        key={ingrediente.id} 
        className="animate-fade-in cursor-pointer transition-all hover:shadow-md hover:border-primary/50"
        onClick={() => setExpandidoId(isExpandido ? null : ingrediente.id)}
      >
        <CardContent className="pt-4 pb-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="font-medium truncate">{nomeExibicao(ingrediente)}</p>
              <p className="text-[11px] text-muted-foreground">
                {getUnidadeAbreviada(ingrediente.unidade_base)} • {formatarCustoUnitario(Number(ingrediente.custo_unitario))}
              </p>
            </div>
            <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => abrirDialogEditar(ingrediente)}>
                <Pencil size={16} />
              </Button>
              <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => setIngredienteExcluir(ingrediente)}>
                <Trash2 size={16} />
              </Button>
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
            </div>
          </div>

          {isExpandido && (
            <div className="space-y-2 pt-3 mt-3 border-t border-border animate-fade-in text-sm">
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Custo por {getUnidadeAbreviada(ingrediente.unidade_base)}</span>
                <span className="font-semibold text-primary">{formatarCustoUnitario(Number(ingrediente.custo_unitario))}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Unidade nas receitas</span>
                <span className="font-medium">{getUnidadeLabel(ingrediente.unidade_base)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Valor informado na compra</span>
                <span className="font-medium">{formatarMoeda(Number(ingrediente.custo_embalagem))}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Quantidade da embalagem</span>
                <span className="font-medium">
                  {formatarQuantidadeEmbalagem(
                    Number(ingrediente.quantidade_embalagem),
                    ingrediente.unidade_base,
                  )}
                </span>
              </div>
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
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h1 className="page-header mb-0">Ingredientes e Embalagens</h1>
      </div>

      {insumosOffline && insumosErrorMessage && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-lg border border-destructive/40 bg-destructive/10 text-sm">
          <div className="flex items-start gap-2 flex-1">
            <AlertTriangle className="h-4 w-4 text-destructive shrink-0 mt-0.5" />
            <p className="text-destructive">{insumosErrorMessage}</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => refetchInsumos()}>
            Recarregar
          </Button>
        </div>
      )}

      {ingredientes.length === 0 ? (
        <EmptyState
          icon={Carrot}
          titulo="Nenhum ingrediente cadastrado ainda"
          descricao="Cadastre seu primeiro ingrediente para começar. Depois você poderá usá-los nas fichas técnicas."
          acao={{
            label: 'Cadastrar primeiro ingrediente',
            onClick: () => abrirDialogNovo('ingrediente'),
          }}
        />
      ) : (
        <div className="space-y-4">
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

          <Tabs value={abaAtiva} onValueChange={setAbaAtiva}>
            <div className="flex items-center justify-between">
              <TabsList>
                <TabsTrigger value="ingredientes">
                  🥕 Ingredientes
                  <Badge variant="outline" className="ml-2">{listaIngredientes.length}</Badge>
                </TabsTrigger>
                <TabsTrigger value="embalagens">
                  📦 Embalagens
                  <Badge variant="outline" className="ml-2">{listaEmbalagens.length}</Badge>
                </TabsTrigger>
              </TabsList>
              <Button size="sm" onClick={() => abrirDialogNovo(abaAtiva === 'embalagens' ? 'embalagem' : 'ingrediente')}>
                <Plus size={16} className="mr-2" />
                {abaAtiva === 'embalagens' ? 'Nova Embalagem' : 'Novo Ingrediente'}
              </Button>
            </div>
            
            <TabsContent value="ingredientes">
              {listaIngredientes.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground space-y-2">
                  <Search size={32} className="mx-auto mb-2 opacity-50" />
                  <p className="font-medium">
                    {busca ? 'Nenhum ingrediente encontrado' : 'Nenhum ingrediente cadastrado'}
                  </p>
                  <p className="text-xs">
                    {busca
                      ? `Tente outro termo ou limpe o campo de busca.`
                      : 'Cadastre seu primeiro ingrediente para começar a montar as fichas técnicas.'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {listaIngredientes.map(renderCard)}
                </div>
              )}
            </TabsContent>
            
            <TabsContent value="embalagens">
              {listaEmbalagens.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground space-y-2">
                  <p className="font-medium">
                    {busca ? 'Nenhuma embalagem encontrada' : 'Nenhuma embalagem cadastrada'}
                  </p>
                  <p className="text-xs">
                    {busca
                      ? `Tente outro termo ou limpe o campo de busca.`
                      : 'Cadastre suas embalagens para incluir o custo correto nas fichas técnicas.'}
                  </p>
                  {!busca && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-2"
                      onClick={() => abrirDialogNovo('embalagem')}
                    >
                      <Plus size={16} className="mr-2" />
                      Cadastrar embalagem
                    </Button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {listaEmbalagens.map(renderCard)}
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
                ? 'Cadastre embalagens e descartáveis usados nos produtos.' 
                : 'Preencha os dados do ingrediente conforme a compra.'}
            </DialogDescription>
            <p className="text-xs text-muted-foreground pt-1">
              {form.categoria === 'embalagem'
                ? 'Cadastre o valor e a quantidade por embalagem para calcular o custo por unidade.'
                : 'Preencha os dados conforme aparecem na embalagem do produto.'}
            </p>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label className="input-label">Nome</Label>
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
              <Label className="input-label">Quanto você pagou?</Label>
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
                    <SelectTrigger className="bg-background w-[88px] shrink-0">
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
                  <div className="flex h-10 w-[88px] shrink-0 items-center justify-center rounded-md border bg-muted/40 text-sm text-muted-foreground">
                    un
                  </div>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                Informe a quantidade indicada na embalagem do produto. O CustoCerto calculará automaticamente o custo por grama, mililitro ou unidade.
                {form.categoria === 'ingrediente' && form.unidade_compra === 'L' && (
                  <> Para litros, informe o valor da embalagem (ex.: 1 L = informe 1).</>
                )}
                {form.categoria === 'ingrediente' && form.unidade_compra === 'kg' && (
                  <> Para quilos, informe o valor da embalagem (ex.: 1 kg = informe 1).</>
                )}
              </p>
            </div>
            {payloadQuantidade.quantidade_embalagem > 0 && (
              <div className="bg-primary/10 rounded-lg p-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">
                    Custo por {getUnidadeAbreviada(payloadQuantidade.unidade_base)}
                  </span>
                  <span className="font-bold text-primary">{formatarCustoUnitario(custoUnitarioPreview)}</span>
                </div>
              </div>
            )}
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDialogAberto(false)}>
              <X size={16} className="mr-2" />
              Cancelar
            </Button>
            <Button onClick={salvar} disabled={!formularioValido || adicionando || atualizando}>
              <Save size={16} className="mr-2" />
              {adicionando || atualizando ? 'Salvando...' : 'Salvar'}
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
    </div>
  );
}
