import { useState, useMemo } from 'react';
import { Plus, Pencil, Trash2, Package, Save, X, AlertTriangle, Search, ShoppingBag, ChefHat, FileText } from 'lucide-react';
import { useProdutos, useProdutosTaxas } from '@/hooks/useProdutos';
import { useCustosVariaveis } from '@/hooks/useCustos';
import { useFichasTecnicas } from '@/hooks/useFichasTecnicas';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/EmptyState';
import { InputMoeda } from '@/components/ui/InputMoeda';
import { formatarMoeda, getTipoProdutoLabel, formatarNomeExibicao } from '@/lib/formatters';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { Produto, TipoProduto } from '@/types';
import {
  Dialog,
  DialogContent,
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

type CategoriaProduto = 'doce' | 'salgado' | null;

interface FormProduto {
  nome: string;
  tipo: TipoProduto;
  preco_venda: number;
  custo_compra: number | null;
  rendimento: number;
  taxas_selecionadas: string[];
  categoria: CategoriaProduto;
}

const formInicial: FormProduto = {
  nome: '',
  tipo: 'unitario',
  preco_venda: 0,
  custo_compra: null,
  rendimento: 1,
  taxas_selecionadas: [],
  categoria: null,
};

export default function Produtos() {
  const navigate = useNavigate();
  const { produtos, isLoading, adicionar, atualizar, remover, adicionando, atualizando } = useProdutos();
  const { custosVariaveis } = useCustosVariaveis();
  const { sincronizarTaxas } = useProdutosTaxas();
  const { fichas } = useFichasTecnicas();

  const [dialogAberto, setDialogAberto] = useState(false);
  const [produtoEditando, setProdutoEditando] = useState<typeof produtos[0] | null>(null);
  const [produtoExcluir, setProdutoExcluir] = useState<typeof produtos[0] | null>(null);
  const [form, setForm] = useState<FormProduto>(formInicial);
  const [busca, setBusca] = useState('');

  const taxasPercentuais = useMemo(() => 
    custosVariaveis.filter(c => c.tipo === 'percentual' && c.ativo),
    [custosVariaveis]
  );

  const { produtosRevenda, produtosProduzidos } = useMemo(() => {
    const termo = busca.toLowerCase().trim();
    const filtrados = termo 
      ? produtos.filter(p => p.nome.toLowerCase().includes(termo))
      : produtos;
    
    return {
      produtosRevenda: filtrados.filter(p => p.tipo === 'revenda'),
      produtosProduzidos: filtrados.filter(p => p.tipo !== 'revenda'),
    };
  }, [produtos, busca]);

  const abrirDialogNovo = () => {
    setProdutoEditando(null);
    setForm(formInicial);
    setDialogAberto(true);
  };

  const abrirDialogEditar = (produto: typeof produtos[0]) => {
    setProdutoEditando(produto);
    setForm({
      nome: produto.nome,
      tipo: produto.tipo as TipoProduto,
      preco_venda: Number(produto.preco_venda),
      custo_compra: produto.custo_compra ? Number(produto.custo_compra) : null,
      rendimento: produto.rendimento || 1,
      taxas_selecionadas: produto.produtos_taxas?.map(t => t.custo_variavel_id) || [],
      categoria: (produto as any).categoria || null,
    });
    setDialogAberto(true);
  };

  const salvar = async () => {
    if (!form.nome.trim() || !form.tipo) return;

    if (produtoEditando) {
      atualizar({ 
        id: produtoEditando.id, 
        nome: form.nome,
        tipo: form.tipo,
        preco_venda: form.preco_venda,
        custo_compra: form.tipo === 'revenda' ? form.custo_compra : null,
        rendimento: form.tipo === 'receita' ? form.rendimento : 1,
        categoria: form.tipo !== 'revenda' ? form.categoria : null,
      } as any);
      await sincronizarTaxas(produtoEditando.id, form.taxas_selecionadas);
    } else {
      adicionar({
        nome: form.nome,
        tipo: form.tipo,
        preco_venda: form.preco_venda,
        custo_compra: form.tipo === 'revenda' ? form.custo_compra : null,
        rendimento: form.tipo === 'receita' ? form.rendimento : 1,
        categoria: form.tipo !== 'revenda' ? form.categoria : null,
      } as any);
    }
    setDialogAberto(false);
    setForm(formInicial);
  };

  const confirmarExclusao = () => {
    if (produtoExcluir) {
      remover(produtoExcluir.id);
      setProdutoExcluir(null);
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

  const renderProdutoCard = (produto: typeof produtos[0]) => {
    const isProduzido = produto.tipo === 'unitario' || produto.tipo === 'receita';
    const temFicha = isProduzido ? fichas.some((f) => f.produto_id === produto.id) : false;
    const precisaFicha = isProduzido;
    
    return (
      <Card 
        key={produto.id} 
        className={`animate-fade-in cursor-pointer transition-all hover:shadow-md hover:border-primary/50 ${
          precisaFicha && !temFicha ? 'border-dashed border-warning/60' : ''
        }`}
        onClick={() => abrirDialogEditar(produto)}
      >
        <CardContent className="pt-4 pb-3">
          <div className="flex items-center justify-between gap-2">
            <div className="truncate flex flex-col gap-0.5">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-medium truncate">{formatarNomeExibicao(produto.nome)}</span>
                <Badge 
                  variant="outline" 
                  className={`text-xs font-normal whitespace-nowrap ${
                    isProduzido ? 'bg-success/10 text-success border-success/30' : 'bg-primary/10 text-primary border-primary/30'
                  }`}
                >
                  {isProduzido ? 'Produzido' : 'Revenda'}
                </Badge>
                {isProduzido && temFicha && (
                  <Badge variant="secondary" className="text-[10px] font-normal whitespace-nowrap">
                    Ficha criada
                  </Badge>
                )}
                {isProduzido && !temFicha && (
                  <Badge variant="outline" className="text-[10px] font-normal text-warning border-warning/60 whitespace-nowrap">
                    Ficha pendente
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                <span>Preço: {formatarMoeda(Number(produto.preco_venda))}</span>
                {(produto as any).categoria && produto.tipo !== 'revenda' && (
                  <span>• {(produto as any).categoria === 'doce' ? 'Doce' : 'Salgado'}</span>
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
          {/* Atalho ficha técnica - só mostra "Criar" quando falta para produtos produzidos */}
          {precisaFicha && !temFicha && (
            <div className="pt-3 mt-3 border-t border-border" onClick={(e) => e.stopPropagation()}>
              <Button
                variant="outline"
                size="sm"
                className="w-full text-xs"
                onClick={() => navigate('/fichas-tecnicas')}
              >
                <FileText size={14} className="mr-2" />
                Criar Ficha Técnica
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="page-header mb-0">Produtos</h1>
        <Button onClick={abrirDialogNovo}>
          <Plus size={18} className="mr-2" />
          Novo Produto
        </Button>
      </div>

      {produtos.length === 0 ? (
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
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground" size={18} />
            <Input
              placeholder="Buscar produto pelo nome..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className="pl-10 bg-background"
            />
          </div>

          {produtosProduzidos.length === 0 && produtosRevenda.length === 0 && busca && (
            <div className="text-center py-8 text-muted-foreground">
              <Search size={32} className="mx-auto mb-2 opacity-50" />
              <p>Nenhum produto encontrado para &quot;{busca}&quot;. Tente outro termo.</p>
            </div>
          )}

          {produtosProduzidos.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-lg font-semibold">
                <ChefHat size={20} className="text-success" />
                <span>Produtos Produzidos</span>
                <Badge className="ml-2 bg-success/20 text-success border-success/30">{produtosProduzidos.length}</Badge>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {produtosProduzidos.map(renderProdutoCard)}
              </div>
            </div>
          )}

          {produtosRevenda.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-lg font-semibold">
                <ShoppingBag size={20} className="text-primary" />
                <span>Comprados para Revenda</span>
                <Badge className="ml-2 bg-primary/20 text-primary border-primary/30">{produtosRevenda.length}</Badge>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {produtosRevenda.map(renderProdutoCard)}
              </div>
            </div>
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
                onValueChange={(value: TipoProduto) => setForm({ ...form, tipo: value })}
                className="mt-2 space-y-2"
              >
                <div className="flex items-start space-x-3 p-3 rounded-lg border bg-background">
                  <RadioGroupItem value="unitario" id="unitario" />
                  <div className="flex-1">
                    <Label htmlFor="unitario" className="cursor-pointer font-medium">Produzido unitário</Label>
                    <p className="text-xs text-muted-foreground">
                      Ideal para produtos vendidos por unidade (ex: potes, fatias). 1 ficha técnica = 1 unidade vendida.
                    </p>
                  </div>
                </div>
                <div className="flex items-start space-x-3 p-3 rounded-lg border bg-background">
                  <RadioGroupItem value="receita" id="receita" />
                  <div className="flex-1">
                    <Label htmlFor="receita" className="cursor-pointer font-medium">Produzido por receita (lote)</Label>
                    <p className="text-xs text-muted-foreground">
                      Para receitas que rendem várias unidades (ex: bolo inteiro que vira fatias). 1 ficha técnica = várias unidades.
                    </p>
                  </div>
                </div>
                <div className="flex items-start space-x-3 p-3 rounded-lg border bg-background">
                  <RadioGroupItem value="revenda" id="revenda" />
                  <div className="flex-1">
                    <Label htmlFor="revenda" className="cursor-pointer font-medium">Comprado para revenda</Label>
                    <p className="text-xs text-muted-foreground">
                      Produtos prontos que você apenas revende (ex: bebidas, salgados prontos). Sem ficha técnica, usa só o custo de compra.
                    </p>
                  </div>
                </div>
              </RadioGroup>
            </div>

            {form.tipo !== 'revenda' && (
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
                  Usado apenas para produtos produzidos. Produtos de revenda não precisam de categoria aqui.
                </p>
              </div>
            )}

            {form.tipo === 'receita' && (
              <div>
                <Label className="input-label">Quantas unidades essa receita rende?</Label>
                <Input
                  type="number"
                  placeholder="Ex: 10 (um bolo que vira 10 fatias)"
                  value={form.rendimento || ''}
                  onChange={(e) => setForm({ ...form, rendimento: Number(e.target.value) || 1 })}
                  className="bg-background"
                  min={1}
                />
              </div>
            )}

            {form.tipo === 'revenda' && (
              <div>
                <Label className="input-label">Custo de Compra (por unidade)</Label>
                <InputMoeda
                  value={form.custo_compra || 0}
                  onChange={(valor) => setForm({ ...form, custo_compra: valor })}
                  className="bg-background"
                />
                <p className="text-[11px] text-muted-foreground mt-1">
                  Informe quanto você paga em cada unidade vendida (ex: 1 lata, 1 garrafa).
                </p>
              </div>
            )}

            <div>
              <Label className="input-label">Preço de Venda</Label>
              <InputMoeda
                value={form.preco_venda}
                onChange={(valor) => setForm({ ...form, preco_venda: valor })}
                className="bg-background"
              />
            </div>

            {taxasPercentuais.length > 0 && (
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
            <Button onClick={salvar} disabled={!form.nome.trim() || adicionando || atualizando}>
              <Save size={16} className="mr-2" />
              {produtoEditando ? 'Salvar' : 'Adicionar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!produtoExcluir} onOpenChange={() => setProdutoExcluir(null)}>
        <AlertDialogContent className="bg-card">
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir produto?</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir "{produtoExcluir ? formatarNomeExibicao(produtoExcluir.nome) : ''}"? 
              Esta ação não pode ser desfeita e também removerá a ficha técnica associada.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmarExclusao}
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
