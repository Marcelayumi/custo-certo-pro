import { useState, useMemo, useEffect } from 'react';
import { Plus, Trash2, FileText, Save, Package } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { EmptyState } from '@/components/ui/EmptyState';
import { InputMoeda } from '@/components/ui/InputMoeda';
import { formatarMoeda, getUnidadeAbreviada, gerarId } from '@/lib/formatters';
import type { ItemFichaTecnica } from '@/types';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

interface ItemForm extends ItemFichaTecnica {
  tempId: string;
}

export default function FichaTecnica() {
  const { dados, salvarFichaTecnica, obterFichaPorProduto } = useApp();
  const navigate = useNavigate();
  
  const [produtoSelecionadoId, setProdutoSelecionadoId] = useState<string>('');
  const [itens, setItens] = useState<ItemForm[]>([]);
  const [custoEmbalagem, setCustoEmbalagem] = useState<number>(0);
  const [alterado, setAlterado] = useState(false);

  const produtoSelecionado = useMemo(() => 
    dados.produtos.find(p => p.id === produtoSelecionadoId),
    [dados.produtos, produtoSelecionadoId]
  );

  // Carregar ficha existente quando selecionar produto
  useEffect(() => {
    if (produtoSelecionadoId) {
      const fichaExistente = obterFichaPorProduto(produtoSelecionadoId);
      if (fichaExistente) {
        setItens(fichaExistente.itens.map(item => ({
          ...item,
          tempId: gerarId(),
        })));
        setCustoEmbalagem(fichaExistente.custoEmbalagem);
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
      const ingrediente = dados.ingredientes.find(i => i.id === item.ingredienteId);
      const custoTotal = ingrediente ? ingrediente.custoUnitario * item.quantidade : 0;
      return { ...item, custoTotal, ingrediente };
    });
  }, [itens, dados.ingredientes]);

  const custoTotalIngredientes = useMemo(() => 
    itensComCusto.reduce((acc, item) => acc + item.custoTotal, 0),
    [itensComCusto]
  );

  const custoTotalProduto = custoTotalIngredientes + custoEmbalagem;

  const adicionarItem = () => {
    if (dados.ingredientes.length === 0) {
      toast.error('Cadastre ingredientes primeiro');
      return;
    }
    setItens([...itens, {
      tempId: gerarId(),
      ingredienteId: '',
      quantidade: 0,
      custoTotal: 0,
    }]);
    setAlterado(true);
  };

  const removerItem = (tempId: string) => {
    setItens(itens.filter(item => item.tempId !== tempId));
    setAlterado(true);
  };

  const atualizarItem = (tempId: string, campo: 'ingredienteId' | 'quantidade', valor: string | number) => {
    setItens(itens.map(item => 
      item.tempId === tempId ? { ...item, [campo]: valor } : item
    ));
    setAlterado(true);
  };

  const atualizarCustoEmbalagem = (valor: number) => {
    setCustoEmbalagem(valor);
    setAlterado(true);
  };

  const salvar = () => {
    if (!produtoSelecionadoId) return;
    
    const itensValidos = itens.filter(item => item.ingredienteId && item.quantidade > 0);
    
    salvarFichaTecnica({
      produtoId: produtoSelecionadoId,
      itens: itensValidos.map(({ tempId, ...item }) => ({
        ingredienteId: item.ingredienteId,
        quantidade: item.quantidade,
        custoTotal: itensComCusto.find(i => i.tempId === tempId)?.custoTotal || 0,
      })),
      custoEmbalagem,
      custoTotal: custoTotalProduto,
    });
    
    setAlterado(false);
    toast.success('Ficha técnica salva com sucesso!');
  };

  if (dados.produtos.length === 0) {
    return (
      <div className="space-y-6 animate-fade-in">
        <h1 className="page-header">Ficha Técnica</h1>
        <EmptyState
          icon={Package}
          titulo="Nenhum produto cadastrado"
          descricao="Cadastre seus produtos primeiro para criar as fichas técnicas."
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
        <h1 className="page-header mb-0">Ficha Técnica</h1>
        {produtoSelecionadoId && (
          <Button onClick={salvar} disabled={!alterado}>
            <Save size={18} className="mr-2" />
            Salvar Ficha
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
              {dados.produtos.map((produto) => (
                <SelectItem key={produto.id} value={produto.id}>
                  {produto.nome} - {produto.tamanho}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {produtoSelecionadoId && (
        <>
          {/* Lista de Ingredientes */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg">Ingredientes Utilizados</CardTitle>
              <Button variant="outline" size="sm" onClick={adicionarItem}>
                <Plus size={16} className="mr-2" />
                Adicionar
              </Button>
            </CardHeader>
            <CardContent>
              {itens.length === 0 ? (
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
                          value={item.ingredienteId}
                          onValueChange={(valor) => atualizarItem(item.tempId, 'ingredienteId', valor)}
                        >
                          <SelectTrigger className="bg-background">
                            <SelectValue placeholder="Selecione" />
                          </SelectTrigger>
                          <SelectContent className="bg-popover border shadow-lg">
                            {dados.ingredientes.map((ing) => (
                              <SelectItem key={ing.id} value={ing.id}>
                                {ing.nome} ({formatarMoeda(ing.custoUnitario)}/{getUnidadeAbreviada(ing.unidadeMedida)})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="md:col-span-3">
                        <Label className="input-label md:hidden">
                          Quantidade {item.ingrediente && `(${getUnidadeAbreviada(item.ingrediente.unidadeMedida)})`}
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
              
              <div className="flex justify-between items-center py-3 bg-primary/10 rounded-lg px-4">
                <span className="font-semibold">Custo Total do Produto</span>
                <span className="text-xl font-bold text-primary">{formatarMoeda(custoTotalProduto)}</span>
              </div>

              {produtoSelecionado && (
                <div className="flex justify-between items-center py-2 text-sm">
                  <span className="text-muted-foreground">Preço de Venda</span>
                  <span className="font-semibold">{formatarMoeda(produtoSelecionado.precoVenda)}</span>
                </div>
              )}
              
              {produtoSelecionado && produtoSelecionado.precoVenda > 0 && (
                <div className="flex justify-between items-center py-2 text-sm">
                  <span className="text-muted-foreground">Lucro Bruto Estimado</span>
                  <span className={`font-semibold ${produtoSelecionado.precoVenda - custoTotalProduto >= 0 ? 'text-success' : 'text-destructive'}`}>
                    {formatarMoeda(produtoSelecionado.precoVenda - custoTotalProduto)}
                  </span>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
