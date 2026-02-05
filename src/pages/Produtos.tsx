import { useState, useMemo } from 'react';
import { Plus, Pencil, Trash2, Package, Save, X, AlertTriangle, Search, ShoppingBag, ChefHat } from 'lucide-react';
import { useProdutos, useProdutosTaxas } from '@/hooks/useProdutos';
import { useCustosVariaveis } from '@/hooks/useCustos';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/EmptyState';
import { InputMoeda } from '@/components/ui/InputMoeda';
import { formatarMoeda, getTipoProdutoLabel } from '@/lib/formatters';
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

type CategoriaProduto = 'doce' | 'salgado' | null;

interface FormProduto {
  nome: string;
  tipo: TipoProduto;
  preco_venda: number;
  custo_compra: number | null;
  rendimento: number;
  tempo_producao_horas: number;
  tempo_producao_minutos: number;
  taxas_selecionadas: string[];
  categoria: CategoriaProduto;
}

const formInicial: FormProduto = {
  nome: '',
  tipo: 'unitario',
  preco_venda: 0,
  custo_compra: null,
  rendimento: 1,
  tempo_producao_horas: 0,
  tempo_producao_minutos: 0,
  taxas_selecionadas: [],
  categoria: null,
};

export default function Produtos() {
  const { produtos, isLoading, adicionar, atualizar, remover, adicionando, atualizando } = useProdutos();
  const { custosVariaveis } = useCustosVariaveis();
  const { sincronizarTaxas } = useProdutosTaxas();
  
  const [dialogAberto, setDialogAberto] = useState(false);
  const [produtoEditando, setProdutoEditando] = useState<typeof produtos[0] | null>(null);
  const [produtoExcluir, setProdutoExcluir] = useState<typeof produtos[0] | null>(null);
  const [form, setForm] = useState<FormProduto>(formInicial);
  const [busca, setBusca] = useState('');

  const taxasPercentuais = useMemo(() => 
    custosVariaveis.filter(c => c.tipo === 'percentual' && c.ativo),
    [custosVariaveis]
  );

  // Converter minutos totais para horas e minutos
  const tempoParaHorasMinutos = (minutosTotais: number) => {
    const horas = Math.floor(minutosTotais / 60);
    const minutos = minutosTotais % 60;
    return { horas, minutos };
  };

  // Converter horas e minutos para minutos totais
  const horasMinutosParaTempo = (horas: number, minutos: number) => {
    return (horas * 60) + minutos;
  };

  // Filtrar e separar produtos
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
    const tempoTotal = Number(produto.tempo_producao || 0);
    const { horas, minutos } = tempoParaHorasMinutos(tempoTotal);
    
    setForm({
      nome: produto.nome,
      tipo: produto.tipo as TipoProduto,
      preco_venda: Number(produto.preco_venda),
      custo_compra: produto.custo_compra ? Number(produto.custo_compra) : null,
      rendimento: produto.rendimento || 1,
      tempo_producao_horas: horas,
      tempo_producao_minutos: minutos,
      taxas_selecionadas: produto.produtos_taxas?.map(t => t.custo_variavel_id) || [],
      categoria: (produto as any).categoria || null,
    });
    setDialogAberto(true);
  };

  const salvar = async () => {
    if (!form.nome.trim() || !form.tipo) return;

    const tempoTotalMinutos = horasMinutosParaTempo(form.tempo_producao_horas, form.tempo_producao_minutos);

    if (produtoEditando) {
      atualizar({ 
        id: produtoEditando.id, 
        nome: form.nome,
        tipo: form.tipo,
        preco_venda: form.preco_venda,
        custo_compra: form.tipo === 'revenda' ? form.custo_compra : null,
        rendimento: form.tipo === 'receita' ? form.rendimento : 1,
        tempo_producao: form.tipo !== 'revenda' ? tempoTotalMinutos : 0,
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
        tempo_producao: form.tipo !== 'revenda' ? tempoTotalMinutos : 0,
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

  const formatarTempo = (minutosTotais: number) => {
    const { horas, minutos } = tempoParaHorasMinutos(minutosTotais);
    if (horas === 0) return `${minutos}min`;
    if (minutos === 0) return `${horas}h`;
    return `${horas}h ${minutos}min`;
  };

  const renderProdutoCard = (produto: typeof produtos[0]) => {
    const fichaTecnica = produto.fichas_tecnicas?.[0];
    const temFicha = !!fichaTecnica;
    const precisaFicha = produto.tipo !== 'revenda';
    const custoProducao = produto.tipo === 'revenda' 
      ? Number(produto.custo_compra || 0)
      : fichaTecnica?.custo_total 
        ? Number(fichaTecnica.custo_total) / (produto.rendimento || 1)
        : 0;
    
    const isProduzido = produto.tipo !== 'revenda';
    
    return (
      <Card 
        key={produto.id} 
        className="animate-fade-in cursor-pointer transition-all hover:shadow-md hover:border-primary/50"
        onClick={() => abrirDialogEditar(produto)}
      >
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center justify-between">
            <div className="truncate flex items-center gap-2">
              <span>{produto.nome}</span>
              <Badge 
                variant="outline" 
                className={`text-xs font-normal ${isProduzido ? 'bg-success/10 text-success border-success/30' : 'bg-primary/10 text-primary border-primary/30'}`}
              >
                {isProduzido ? 'Produzido' : 'Revenda'}
              </Badge>
            </div>
            <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => abrirDialogEditar(produto)}
              >
                <Pencil size={16} />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-destructive hover:text-destructive"
                onClick={() => setProdutoExcluir(produto)}
              >
                <Trash2 size={16} />
              </Button>
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Preço de Venda</span>
            <span className="font-semibold">{formatarMoeda(Number(produto.preco_venda))}</span>
          </div>
          {produto.tipo === 'receita' && produto.rendimento > 1 && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">Rendimento</span>
              <span>{produto.rendimento} unidades</span>
            </div>
          )}
          {produto.tipo !== 'revenda' && Number(produto.tempo_producao) > 0 && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">Tempo de Produção</span>
              <span>{formatarTempo(Number(produto.tempo_producao))}</span>
            </div>
          )}
          {produto.produtos_taxas && produto.produtos_taxas.length > 0 && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">Taxas</span>
              <span className="text-xs">
                {produto.produtos_taxas.map(t => t.custos_variaveis?.nome).join(', ')}
              </span>
            </div>
          )}
          {(temFicha || produto.tipo === 'revenda') && (
            <div className="flex justify-between pt-2 border-t border-border">
              <span className="text-muted-foreground">Custo Unitário</span>
              <span className="font-semibold text-destructive">
                {formatarMoeda(custoProducao)}
              </span>
            </div>
          )}
          {precisaFicha && !temFicha && (
            <div className="pt-2 border-t border-border">
              <span className="text-xs text-warning flex items-center gap-1">
                <AlertTriangle size={14} />
                Falta ficha técnica
              </span>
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
          titulo="Nenhum produto cadastrado"
          descricao="Cadastre os produtos que você vende para calcular custos e lucros."
          acao={{
            label: 'Adicionar Produto',
            onClick: abrirDialogNovo,
          }}
        />
      ) : (
        <div className="space-y-6">
          {/* Campo de busca */}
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
              <p>Nenhum produto encontrado para "{busca}"</p>
            </div>
          )}

          {/* Seção: Produtos Produzidos */}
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

          {/* Seção: Produtos de Revenda */}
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

      {/* Dialog de Cadastro/Edição */}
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
                    <p className="text-xs text-muted-foreground">1 ficha técnica = 1 unidade vendida</p>
                  </div>
                </div>
                <div className="flex items-start space-x-3 p-3 rounded-lg border bg-background">
                  <RadioGroupItem value="receita" id="receita" />
                  <div className="flex-1">
                    <Label htmlFor="receita" className="cursor-pointer font-medium">Produzido por receita (lote)</Label>
                    <p className="text-xs text-muted-foreground">1 ficha técnica = várias unidades</p>
                  </div>
                </div>
                <div className="flex items-start space-x-3 p-3 rounded-lg border bg-background">
                  <RadioGroupItem value="revenda" id="revenda" />
                  <div className="flex-1">
                    <Label htmlFor="revenda" className="cursor-pointer font-medium">Comprado para revenda</Label>
                    <p className="text-xs text-muted-foreground">Sem ficha técnica, custo direto</p>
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
                    <SelectValue placeholder="Selecione a categoria" />
                  </SelectTrigger>
                  <SelectContent className="bg-popover border shadow-lg">
                    <SelectItem value="doce">🍰 Doce</SelectItem>
                    <SelectItem value="salgado">🧀 Salgado</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {form.tipo === 'receita' && (
              <div>
                <Label className="input-label">Quantas unidades essa receita rende?</Label>
                <Input
                  type="number"
                  placeholder="Ex: 10"
                  value={form.rendimento || ''}
                  onChange={(e) => setForm({ ...form, rendimento: Number(e.target.value) || 1 })}
                  className="bg-background"
                  min={1}
                />
              </div>
            )}

            {form.tipo !== 'revenda' && (
              <div>
                <Label className="input-label">Tempo de Produção</Label>
                <div className="flex gap-2">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        placeholder="0"
                        value={form.tempo_producao_horas || ''}
                        onChange={(e) => setForm({ ...form, tempo_producao_horas: Number(e.target.value) || 0 })}
                        className="bg-background"
                        min={0}
                      />
                      <span className="text-sm text-muted-foreground">horas</span>
                    </div>
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        placeholder="0"
                        value={form.tempo_producao_minutos || ''}
                        onChange={(e) => setForm({ ...form, tempo_producao_minutos: Math.min(59, Number(e.target.value) || 0) })}
                        className="bg-background"
                        min={0}
                        max={59}
                      />
                      <span className="text-sm text-muted-foreground">min</span>
                    </div>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Tempo para preparar este produto (usado no cálculo de mão de obra)
                </p>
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

      {/* Alert de Confirmação de Exclusão */}
      <AlertDialog open={!!produtoExcluir} onOpenChange={() => setProdutoExcluir(null)}>
        <AlertDialogContent className="bg-card">
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir produto?</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir "{produtoExcluir?.nome}"? 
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
