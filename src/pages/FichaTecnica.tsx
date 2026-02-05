import { useState, useMemo, useEffect } from 'react';
import { Plus, Trash2, FileText, Save, Package, Search, Cookie, Sandwich } from 'lucide-react';
import { useFichasTecnicas } from '@/hooks/useFichasTecnicas';
import { useProdutos } from '@/hooks/useProdutos';
import { useIngredientes } from '@/hooks/useIngredientes';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { EmptyState } from '@/components/ui/EmptyState';
import { InputMoeda } from '@/components/ui/InputMoeda';
import { formatarMoeda, formatarCustoUnitario, getUnidadeAbreviada, gerarId, getTipoProdutoLabel } from '@/lib/formatters';
import { useNavigate } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

interface ItemForm {
  tempId: string;
  ingrediente_id: string;
  quantidade: number;
}

export default function FichaTecnica() {
  const { fichas, obterFichaPorProduto, salvar, salvando } = useFichasTecnicas();
  const { produtos, isLoading: loadingProdutos } = useProdutos();
  const { ingredientes, isLoading: loadingIngredientes } = useIngredientes();
  const navigate = useNavigate();
  
  const [produtoSelecionadoId, setProdutoSelecionadoId] = useState<string>('');
  const [itens, setItens] = useState<ItemForm[]>([]);
  const [custoEmbalagem, setCustoEmbalagem] = useState<number>(0);
  const [alterado, setAlterado] = useState(false);
  const [dialogAberto, setDialogAberto] = useState(false);
  const [busca, setBusca] = useState('');

  // Filtrar apenas produtos que precisam de ficha técnica
  const produtosComFicha = useMemo(() => 
    produtos.filter(p => p.tipo !== 'revenda'),
    [produtos]
  );

  // Produtos com ficha técnica cadastrada
  const produtosComFichaCadastrada = useMemo(() => 
    produtosComFicha.filter(p => fichas.some(f => f.produto_id === p.id)),
    [produtosComFicha, fichas]
  );

  // Separar por categoria
  const { fichasDoces, fichasSalgadas, fichasSemCategoria } = useMemo(() => {
    const comFicha = produtosComFichaCadastrada.map(p => ({
      ...p,
      ficha: fichas.find(f => f.produto_id === p.id)!,
    }));
    
    const termo = busca.toLowerCase().trim();
    const filtrados = termo 
      ? comFicha.filter(p => p.nome.toLowerCase().includes(termo))
      : comFicha;
    
    return {
      fichasDoces: filtrados.filter(p => (p as any).categoria === 'doce'),
      fichasSalgadas: filtrados.filter(p => (p as any).categoria === 'salgado'),
      fichasSemCategoria: filtrados.filter(p => !(p as any).categoria),
    };
  }, [produtosComFichaCadastrada, fichas, busca]);

  const produtoSelecionado = useMemo(() => 
    produtos.find(p => p.id === produtoSelecionadoId),
    [produtos, produtoSelecionadoId]
  );

  // Carregar ficha existente quando selecionar produto
  useEffect(() => {
    if (produtoSelecionadoId) {
      const fichaExistente = obterFichaPorProduto(produtoSelecionadoId);
      if (fichaExistente && fichaExistente.itens_ficha_tecnica) {
        setItens(fichaExistente.itens_ficha_tecnica.map(item => ({
          tempId: gerarId(),
          ingrediente_id: item.ingrediente_id,
          quantidade: Number(item.quantidade),
        })));
        setCustoEmbalagem(Number(fichaExistente.custo_embalagem));
      } else {
        setItens([]);
        setCustoEmbalagem(0);
      }
      setAlterado(false);
      setDialogAberto(true);
    }
  }, [produtoSelecionadoId, obterFichaPorProduto]);

  // Calcular custos dos itens
  const itensComCusto = useMemo(() => {
    return itens.map(item => {
      const ingrediente = ingredientes.find(i => i.id === item.ingrediente_id);
      const custoTotal = ingrediente ? Number(ingrediente.custo_unitario) * item.quantidade : 0;
      return { ...item, custoTotal, ingrediente };
    });
  }, [itens, ingredientes]);

  const custoTotalIngredientes = useMemo(() => 
    itensComCusto.reduce((acc, item) => acc + item.custoTotal, 0),
    [itensComCusto]
  );

  const custoTotalReceita = custoTotalIngredientes + custoEmbalagem;
  const rendimento = produtoSelecionado?.rendimento || 1;
  const custoUnitario = custoTotalReceita / rendimento;

  const adicionarItem = () => {
    if (ingredientes.length === 0) {
      return;
    }
    setItens(prevItens => [...prevItens, {
      tempId: gerarId(),
      ingrediente_id: '',
      quantidade: 0,
    }]);
    setAlterado(true);
  };

  const removerItem = (tempId: string) => {
    setItens(itens.filter(item => item.tempId !== tempId));
    setAlterado(true);
  };

  const atualizarItem = (tempId: string, campo: 'ingrediente_id' | 'quantidade', valor: string | number) => {
    setItens(itens.map(item => 
      item.tempId === tempId ? { ...item, [campo]: valor } : item
    ));
    setAlterado(true);
  };

  const atualizarCustoEmbalagem = (valor: number) => {
    setCustoEmbalagem(valor);
    setAlterado(true);
  };

  const handleSalvar = () => {
    if (!produtoSelecionadoId) return;
    
    const itensValidos = itens.filter(item => item.ingrediente_id && item.quantidade > 0);
    
    salvar({
      produto_id: produtoSelecionadoId,
      itens: itensValidos.map(item => ({
        ingrediente_id: item.ingrediente_id,
        quantidade: item.quantidade,
      })),
      custo_embalagem: custoEmbalagem,
    });
    
    setAlterado(false);
    setDialogAberto(false);
    setProdutoSelecionadoId('');
  };

  const abrirFicha = (produtoId: string) => {
    setProdutoSelecionadoId(produtoId);
  };

  const fecharDialog = () => {
    setDialogAberto(false);
    setProdutoSelecionadoId('');
    setItens([]);
    setCustoEmbalagem(0);
    setAlterado(false);
  };

  const renderFichaCard = (produto: any) => {
    const ficha = fichas.find(f => f.produto_id === produto.id);
    const custoUn = ficha ? Number(ficha.custo_total) / (produto.rendimento || 1) : 0;
    
    return (
      <Card 
        key={produto.id}
        className="cursor-pointer transition-all hover:shadow-md hover:border-primary/50"
        onClick={() => abrirFicha(produto.id)}
      >
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center justify-between">
            <span className="truncate">{produto.nome}</span>
            <Badge variant="outline" className="text-xs">
              {getTipoProdutoLabel(produto.tipo).split(' ')[0]}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex justify-between items-center text-sm">
            <span className="text-muted-foreground">Custo unitário</span>
            <span className="font-semibold text-primary">{formatarMoeda(custoUn)}</span>
          </div>
          {produto.rendimento > 1 && (
            <p className="text-xs text-muted-foreground mt-1">
              Rende {produto.rendimento} unidades
            </p>
          )}
        </CardContent>
      </Card>
    );
  };

  if (loadingProdutos || loadingIngredientes) {
    return (
      <div className="space-y-6 animate-fade-in">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (produtosComFicha.length === 0) {
    return (
      <div className="space-y-6 animate-fade-in">
        <h1 className="page-header">Fichas Técnicas</h1>
        <EmptyState
          icon={Package}
          titulo="Nenhum produto para ficha técnica"
          descricao="Cadastre produtos do tipo 'produzido unitário' ou 'receita' para criar fichas técnicas. Produtos de revenda não precisam de ficha."
          acao={{
            label: 'Cadastrar Produtos',
            onClick: () => navigate('/produtos'),
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <h1 className="page-header mb-0">Fichas Técnicas</h1>
      </div>

      {/* Seletor de Produto para criar nova ficha */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Criar ou Editar Ficha Técnica</CardTitle>
        </CardHeader>
        <CardContent>
          <Select value="" onValueChange={(id) => abrirFicha(id)}>
            <SelectTrigger className="bg-background max-w-md">
              <SelectValue placeholder="Escolha um produto" />
            </SelectTrigger>
            <SelectContent className="bg-popover border shadow-lg">
              {produtosComFicha.map((produto) => {
                const temFicha = fichas.some(f => f.produto_id === produto.id);
                return (
                  <SelectItem key={produto.id} value={produto.id}>
                    <div className="flex items-center gap-2">
                      <span>{produto.nome}</span>
                      <Badge variant="outline" className="text-xs">
                        {getTipoProdutoLabel(produto.tipo).split(' ')[0]}
                      </Badge>
                      {temFicha && <Badge className="text-xs bg-success">✓</Badge>}
                    </div>
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* Fichas existentes por categoria */}
      {produtosComFichaCadastrada.length > 0 && (
        <div className="space-y-6">
          {/* Busca */}
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground" size={18} />
            <Input
              placeholder="Buscar ficha técnica..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className="pl-10 bg-background"
            />
          </div>

          {/* Doces */}
          {fichasDoces.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-lg font-semibold">
                <Cookie size={20} className="text-pink-500" />
                <span>Doces</span>
                <Badge className="ml-2 bg-pink-500/20 text-pink-500 border-pink-500/30">{fichasDoces.length}</Badge>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {fichasDoces.map(renderFichaCard)}
              </div>
            </div>
          )}

          {/* Salgados */}
          {fichasSalgadas.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-lg font-semibold">
                <Sandwich size={20} className="text-amber-500" />
                <span>Salgados</span>
                <Badge className="ml-2 bg-amber-500/20 text-amber-500 border-amber-500/30">{fichasSalgadas.length}</Badge>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {fichasSalgadas.map(renderFichaCard)}
              </div>
            </div>
          )}

          {/* Sem categoria */}
          {fichasSemCategoria.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-lg font-semibold">
                <FileText size={20} className="text-muted-foreground" />
                <span>Outros</span>
                <Badge variant="secondary" className="ml-2">{fichasSemCategoria.length}</Badge>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {fichasSemCategoria.map(renderFichaCard)}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Dialog de Edição da Ficha */}
      <Dialog open={dialogAberto} onOpenChange={fecharDialog}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <span>Ficha Técnica: {produtoSelecionado?.nome}</span>
              <Button onClick={handleSalvar} disabled={!alterado || salvando} size="sm">
                <Save size={16} className="mr-2" />
                {salvando ? 'Salvando...' : 'Salvar'}
              </Button>
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-6 py-4">
            {/* Info do Produto */}
            {produtoSelecionado?.tipo === 'receita' && (
              <Card className="bg-muted/30">
                <CardContent className="py-4">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="text-muted-foreground">Esta receita rende</span>
                    <span className="font-bold text-primary">{rendimento} unidades</span>
                    <span className="text-muted-foreground">(configure em Produtos)</span>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Lista de Ingredientes */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-base">Ingredientes</CardTitle>
                <Button variant="outline" size="sm" onClick={adicionarItem} disabled={ingredientes.length === 0}>
                  <Plus size={16} className="mr-2" />
                  Adicionar
                </Button>
              </CardHeader>
              <CardContent>
                {ingredientes.length === 0 ? (
                  <EmptyState
                    icon={FileText}
                    titulo="Nenhum ingrediente cadastrado"
                    descricao="Cadastre ingredientes primeiro."
                    acao={{
                      label: 'Cadastrar Ingredientes',
                      onClick: () => navigate('/ingredientes'),
                    }}
                  />
                ) : itens.length === 0 ? (
                  <EmptyState
                    icon={FileText}
                    titulo="Nenhum ingrediente adicionado"
                    descricao="Adicione os ingredientes usados neste produto."
                    acao={{
                      label: 'Adicionar Ingrediente',
                      onClick: adicionarItem,
                    }}
                  />
                ) : (
                  <div className="space-y-3">
                    {itensComCusto.map((item) => (
                      <div key={item.tempId} className="flex items-center gap-2 p-2 bg-muted/30 rounded-lg">
                        <div className="flex-1">
                          <Select
                            value={item.ingrediente_id}
                            onValueChange={(valor) => atualizarItem(item.tempId, 'ingrediente_id', valor)}
                          >
                            <SelectTrigger className="bg-background">
                              <SelectValue placeholder="Selecione" />
                            </SelectTrigger>
                            <SelectContent className="bg-popover border shadow-lg z-50 max-h-60 overflow-y-auto">
                              {ingredientes.map((ing) => (
                                <SelectItem key={ing.id} value={ing.id}>
                                  {ing.nome} ({formatarCustoUnitario(Number(ing.custo_unitario))}/{getUnidadeAbreviada(ing.unidade_base)})
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="w-24">
                          <Input
                            type="number"
                            placeholder="Qtd"
                            value={item.quantidade || ''}
                            onChange={(e) => atualizarItem(item.tempId, 'quantidade', Number(e.target.value))}
                            className="bg-background"
                            min={0}
                            step="any"
                          />
                        </div>
                        <span className="w-20 text-right font-semibold text-destructive text-sm">
                          {formatarMoeda(item.custoTotal)}
                        </span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive"
                          onClick={() => removerItem(item.tempId)}
                        >
                          <Trash2 size={16} />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Resumo */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Resumo</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Ingredientes</span>
                  <span className="font-semibold">{formatarMoeda(custoTotalIngredientes)}</span>
                </div>
                
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-muted-foreground">Embalagem</Label>
                  <InputMoeda
                    value={custoEmbalagem}
                    onChange={atualizarCustoEmbalagem}
                    className="bg-background w-32"
                  />
                </div>
                
                <div className="flex justify-between items-center pt-2 border-t">
                  <span className="text-muted-foreground">Total da Receita</span>
                  <span className="font-semibold">{formatarMoeda(custoTotalReceita)}</span>
                </div>

                {rendimento > 1 && (
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-muted-foreground">÷ Rendimento ({rendimento} un)</span>
                    <span className="text-muted-foreground">= {formatarMoeda(custoUnitario)}/un</span>
                  </div>
                )}
                
                <div className="flex justify-between items-center py-3 bg-primary/10 rounded-lg px-4">
                  <span className="font-semibold">Custo por Unidade</span>
                  <span className="text-xl font-bold text-primary">{formatarMoeda(custoUnitario)}</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
