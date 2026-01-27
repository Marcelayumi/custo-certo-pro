import { useState, useMemo, useEffect } from 'react';
import { Plus, Trash2, FileText, Save, Package } from 'lucide-react';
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

  // Filtrar apenas produtos que precisam de ficha técnica
  const produtosComFicha = useMemo(() => 
    produtos.filter(p => p.tipo !== 'revenda'),
    [produtos]
  );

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
        {produtoSelecionadoId && (
          <Button onClick={handleSalvar} disabled={!alterado || salvando}>
            <Save size={18} className="mr-2" />
            {salvando ? 'Salvando...' : 'Salvar Ficha'}
          </Button>
        )}
      </div>

      {/* Seletor de Produto */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Selecione o Produto</CardTitle>
        </CardHeader>
        <CardContent>
          <Select value={produtoSelecionadoId} onValueChange={setProdutoSelecionadoId}>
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

      {produtoSelecionadoId && (
        <>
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
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg">Ingredientes Utilizados</CardTitle>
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
                <div className="space-y-4">
                  {/* Header */}
                  <div className="hidden md:grid md:grid-cols-12 gap-4 text-sm font-medium text-muted-foreground pb-2 border-b">
                    <div className="col-span-5">Ingrediente</div>
                    <div className="col-span-3">Quantidade</div>
                    <div className="col-span-3 text-right">Custo</div>
                    <div className="col-span-1"></div>
                  </div>
                  
                  {itensComCusto.map((item) => (
                    <div key={item.tempId} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end p-3 bg-muted/30 rounded-lg">
                      <div className="md:col-span-5">
                        <Label className="input-label md:hidden">Ingrediente</Label>
                        <Select
                          value={item.ingrediente_id}
                          onValueChange={(valor) => atualizarItem(item.tempId, 'ingrediente_id', valor)}
                        >
                          <SelectTrigger className="bg-background">
                            <SelectValue placeholder="Selecione ingrediente" />
                          </SelectTrigger>
                          <SelectContent className="bg-popover border shadow-lg z-50 max-h-60 overflow-y-auto">
                            {ingredientes.length > 0 ? (
                              ingredientes.map((ing) => (
                                <SelectItem key={ing.id} value={ing.id}>
                                  {ing.nome} ({formatarCustoUnitario(Number(ing.custo_unitario))}/{getUnidadeAbreviada(ing.unidade_base)})
                                </SelectItem>
                              ))
                            ) : (
                              <div className="px-2 py-4 text-sm text-muted-foreground text-center">
                                Nenhum ingrediente cadastrado
                              </div>
                            )}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="md:col-span-3">
                        <Label className="input-label md:hidden">
                          Quantidade {item.ingrediente && `(${getUnidadeAbreviada(item.ingrediente.unidade_base)})`}
                        </Label>
                        <Input
                          type="number"
                          placeholder="0"
                          value={item.quantidade || ''}
                          onChange={(e) => atualizarItem(item.tempId, 'quantidade', Number(e.target.value))}
                          className="bg-background"
                          min={0}
                          step="any"
                        />
                      </div>
                      <div className="md:col-span-3 flex items-center justify-between md:justify-end">
                        <span className="md:hidden text-sm text-muted-foreground">Custo:</span>
                        <span className="font-semibold text-destructive">
                          {formatarMoeda(item.custoTotal)}
                        </span>
                      </div>
                      <div className="md:col-span-1 flex justify-end">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-9 w-9 text-destructive hover:text-destructive"
                          onClick={() => removerItem(item.tempId)}
                        >
                          <Trash2 size={16} />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Resumo de Custos */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Resumo de Custos</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between items-center py-2 border-b border-border">
                <span className="text-muted-foreground">Custo dos Ingredientes</span>
                <span className="font-semibold">{formatarMoeda(custoTotalIngredientes)}</span>
              </div>
              
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-2 border-b border-border">
                <Label className="text-muted-foreground">Custo de Embalagem</Label>
                <InputMoeda
                  value={custoEmbalagem}
                  onChange={atualizarCustoEmbalagem}
                  className="bg-background sm:max-w-[180px]"
                />
              </div>
              
              <div className="flex justify-between items-center py-2 border-b border-border">
                <span className="text-muted-foreground">Custo Total da {produtoSelecionado?.tipo === 'receita' ? 'Receita' : 'Ficha'}</span>
                <span className="font-semibold">{formatarMoeda(custoTotalReceita)}</span>
              </div>

              {rendimento > 1 && (
                <div className="flex justify-between items-center py-2 border-b border-border text-sm">
                  <span className="text-muted-foreground">÷ Rendimento ({rendimento} un)</span>
                  <span className="text-muted-foreground">= {formatarMoeda(custoUnitario)}/un</span>
                </div>
              )}
              
              <div className="flex justify-between items-center py-3 bg-primary/10 rounded-lg px-4">
                <span className="font-semibold">Custo por Unidade Vendida</span>
                <span className="text-xl font-bold text-primary">{formatarMoeda(custoUnitario)}</span>
              </div>

              {produtoSelecionado && Number(produtoSelecionado.preco_venda) > 0 && (
                <>
                  <div className="flex justify-between items-center py-2 text-sm">
                    <span className="text-muted-foreground">Preço de Venda</span>
                    <span className="font-semibold">{formatarMoeda(Number(produtoSelecionado.preco_venda))}</span>
                  </div>
                  
                  <div className="flex justify-between items-center py-2 text-sm">
                    <span className="text-muted-foreground">Lucro Bruto Estimado</span>
                    <span className={`font-semibold ${Number(produtoSelecionado.preco_venda) - custoUnitario >= 0 ? 'text-success' : 'text-destructive'}`}>
                      {formatarMoeda(Number(produtoSelecionado.preco_venda) - custoUnitario)}
                    </span>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
