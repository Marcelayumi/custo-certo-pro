import { useState, useMemo } from 'react';
import { Calculator, TrendingUp, TrendingDown, DollarSign, Package } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { EmptyState } from '@/components/ui/EmptyState';
import { InputMoeda } from '@/components/ui/InputMoeda';
import { formatarMoeda, formatarPorcentagem } from '@/lib/formatters';
import { useNavigate } from 'react-router-dom';

export default function Precificacao() {
  const { dados } = useApp();
  const navigate = useNavigate();
  
  const [produtoSelecionadoId, setProdutoSelecionadoId] = useState<string>('');
  const [precoSimulado, setPrecoSimulado] = useState<number>(0);
  const [taxasAdicionais, setTaxasAdicionais] = useState<number>(0);

  const produtoSelecionado = useMemo(() => 
    dados.produtos.find(p => p.id === produtoSelecionadoId),
    [dados.produtos, produtoSelecionadoId]
  );

  const fichaTecnica = useMemo(() => 
    dados.fichasTecnicas.find(f => f.produtoId === produtoSelecionadoId),
    [dados.fichasTecnicas, produtoSelecionadoId]
  );

  // Quando selecionar produto, usar preço atual como simulado
  const handleProdutoChange = (id: string) => {
    setProdutoSelecionadoId(id);
    const produto = dados.produtos.find(p => p.id === id);
    if (produto) {
      setPrecoSimulado(produto.precoVenda);
    }
  };

  const calculos = useMemo(() => {
    if (!produtoSelecionado || !fichaTecnica) return null;

    const custoTotal = fichaTecnica.custoTotal;
    const taxaIfood = produtoSelecionado.taxaIfood;
    
    // Cálculos com preço atual
    const lucroBrutoAtual = produtoSelecionado.precoVenda - custoTotal;
    const valorTaxaIfoodAtual = (produtoSelecionado.precoVenda * taxaIfood) / 100;
    const valorTaxasAdicionaisAtual = (produtoSelecionado.precoVenda * taxasAdicionais) / 100;
    const lucroLiquidoAtual = lucroBrutoAtual - valorTaxaIfoodAtual - valorTaxasAdicionaisAtual;
    const margemBrutaAtual = produtoSelecionado.precoVenda > 0 ? (lucroBrutoAtual / produtoSelecionado.precoVenda) * 100 : 0;
    const margemLiquidaAtual = produtoSelecionado.precoVenda > 0 ? (lucroLiquidoAtual / produtoSelecionado.precoVenda) * 100 : 0;

    // Cálculos com preço simulado
    const lucroBrutoSimulado = precoSimulado - custoTotal;
    const valorTaxaIfoodSimulado = (precoSimulado * taxaIfood) / 100;
    const valorTaxasAdicionaisSimulado = (precoSimulado * taxasAdicionais) / 100;
    const lucroLiquidoSimulado = lucroBrutoSimulado - valorTaxaIfoodSimulado - valorTaxasAdicionaisSimulado;
    const margemBrutaSimulada = precoSimulado > 0 ? (lucroBrutoSimulado / precoSimulado) * 100 : 0;
    const margemLiquidaSimulada = precoSimulado > 0 ? (lucroLiquidoSimulado / precoSimulado) * 100 : 0;

    // Sugestões de preço
    const precoMargem30 = custoTotal / (1 - 0.30 - (taxaIfood / 100) - (taxasAdicionais / 100));
    const precoMargem40 = custoTotal / (1 - 0.40 - (taxaIfood / 100) - (taxasAdicionais / 100));
    const precoMargem50 = custoTotal / (1 - 0.50 - (taxaIfood / 100) - (taxasAdicionais / 100));

    return {
      custoTotal,
      taxaIfood,
      atual: {
        preco: produtoSelecionado.precoVenda,
        lucroBruto: lucroBrutoAtual,
        lucroLiquido: lucroLiquidoAtual,
        margemBruta: margemBrutaAtual,
        margemLiquida: margemLiquidaAtual,
        taxaIfood: valorTaxaIfoodAtual,
        taxasAdicionais: valorTaxasAdicionaisAtual,
      },
      simulado: {
        preco: precoSimulado,
        lucroBruto: lucroBrutoSimulado,
        lucroLiquido: lucroLiquidoSimulado,
        margemBruta: margemBrutaSimulada,
        margemLiquida: margemLiquidaSimulada,
        taxaIfood: valorTaxaIfoodSimulado,
        taxasAdicionais: valorTaxasAdicionaisSimulado,
      },
      sugestoes: {
        margem30: precoMargem30,
        margem40: precoMargem40,
        margem50: precoMargem50,
      },
    };
  }, [produtoSelecionado, fichaTecnica, precoSimulado, taxasAdicionais]);

  // Filtrar apenas produtos com ficha técnica
  const produtosComFicha = useMemo(() => 
    dados.produtos.filter(p => dados.fichasTecnicas.some(f => f.produtoId === p.id)),
    [dados.produtos, dados.fichasTecnicas]
  );

  if (produtosComFicha.length === 0) {
    return (
      <div className="space-y-6 animate-fade-in">
        <h1 className="page-header">Precificação</h1>
        <EmptyState
          icon={Calculator}
          titulo="Nenhum produto com ficha técnica"
          descricao="Para calcular a precificação, primeiro cadastre a ficha técnica dos seus produtos."
          acao={{
            label: 'Criar Ficha Técnica',
            onClick: () => navigate('/ficha-tecnica'),
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <h1 className="page-header">Precificação</h1>

      {/* Seletor e Configurações */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Simular Preços</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label className="input-label">Produto</Label>
              <Select value={produtoSelecionadoId} onValueChange={handleProdutoChange}>
                <SelectTrigger className="bg-background">
                  <SelectValue placeholder="Escolha um produto" />
                </SelectTrigger>
                <SelectContent className="bg-popover border shadow-lg">
                  {produtosComFicha.map((produto) => (
                    <SelectItem key={produto.id} value={produto.id}>
                      {produto.nome} - {produto.tamanho}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            {produtoSelecionadoId && (
              <>
                <div>
                  <Label className="input-label">Preço para Simular</Label>
                  <InputMoeda
                    value={precoSimulado}
                    onChange={setPrecoSimulado}
                    className="bg-background"
                  />
                </div>
                
                <div>
                  <Label className="input-label">Outras Taxas (%)</Label>
                  <Input
                    type="number"
                    value={taxasAdicionais}
                    onChange={(e) => setTaxasAdicionais(Number(e.target.value))}
                    className="bg-background"
                    min={0}
                    max={100}
                    step="0.1"
                  />
                </div>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {calculos && (
        <>
          {/* Custo do Produto */}
          <Card className="bg-muted/30">
            <CardContent className="py-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-destructive/10">
                    <DollarSign className="text-destructive" size={20} />
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Custo Total do Produto</p>
                    <p className="text-xl font-bold text-destructive">{formatarMoeda(calculos.custoTotal)}</p>
                  </div>
                </div>
                <div className="text-sm text-muted-foreground">
                  Taxa iFood: {formatarPorcentagem(calculos.taxaIfood)}
                  {taxasAdicionais > 0 && ` + Outras: ${formatarPorcentagem(taxasAdicionais)}`}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Comparação Atual vs Simulado */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Preço Atual */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Package size={18} />
                  Preço Atual
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="text-2xl font-bold text-center py-2 bg-muted/50 rounded-lg">
                  {formatarMoeda(calculos.atual.preco)}
                </div>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Lucro Bruto</span>
                    <span className={calculos.atual.lucroBruto >= 0 ? 'text-success' : 'text-destructive'}>
                      {formatarMoeda(calculos.atual.lucroBruto)} ({formatarPorcentagem(calculos.atual.margemBruta)})
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Taxa iFood</span>
                    <span className="text-destructive">-{formatarMoeda(calculos.atual.taxaIfood)}</span>
                  </div>
                  {taxasAdicionais > 0 && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Outras Taxas</span>
                      <span className="text-destructive">-{formatarMoeda(calculos.atual.taxasAdicionais)}</span>
                    </div>
                  )}
                  <div className="flex justify-between pt-2 border-t font-medium">
                    <span>Lucro Líquido</span>
                    <span className={calculos.atual.lucroLiquido >= 0 ? 'text-success' : 'text-destructive'}>
                      {formatarMoeda(calculos.atual.lucroLiquido)} ({formatarPorcentagem(calculos.atual.margemLiquida)})
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Preço Simulado */}
            <Card className="border-primary/30">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Calculator size={18} className="text-primary" />
                  Preço Simulado
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="text-2xl font-bold text-center py-2 bg-primary/10 rounded-lg text-primary">
                  {formatarMoeda(calculos.simulado.preco)}
                </div>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Lucro Bruto</span>
                    <span className={calculos.simulado.lucroBruto >= 0 ? 'text-success' : 'text-destructive'}>
                      {formatarMoeda(calculos.simulado.lucroBruto)} ({formatarPorcentagem(calculos.simulado.margemBruta)})
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Taxa iFood</span>
                    <span className="text-destructive">-{formatarMoeda(calculos.simulado.taxaIfood)}</span>
                  </div>
                  {taxasAdicionais > 0 && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Outras Taxas</span>
                      <span className="text-destructive">-{formatarMoeda(calculos.simulado.taxasAdicionais)}</span>
                    </div>
                  )}
                  <div className="flex justify-between pt-2 border-t font-medium">
                    <span>Lucro Líquido</span>
                    <span className={calculos.simulado.lucroLiquido >= 0 ? 'text-success' : 'text-destructive'}>
                      {formatarMoeda(calculos.simulado.lucroLiquido)} ({formatarPorcentagem(calculos.simulado.margemLiquida)})
                    </span>
                  </div>
                </div>

                {/* Diferença */}
                {calculos.atual.preco !== calculos.simulado.preco && (
                  <div className="pt-3 border-t">
                    <div className="flex items-center justify-center gap-2 text-sm">
                      {calculos.simulado.lucroLiquido > calculos.atual.lucroLiquido ? (
                        <>
                          <TrendingUp className="text-success" size={16} />
                          <span className="text-success font-medium">
                            +{formatarMoeda(calculos.simulado.lucroLiquido - calculos.atual.lucroLiquido)} de lucro
                          </span>
                        </>
                      ) : (
                        <>
                          <TrendingDown className="text-destructive" size={16} />
                          <span className="text-destructive font-medium">
                            {formatarMoeda(calculos.simulado.lucroLiquido - calculos.atual.lucroLiquido)} de lucro
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Sugestões de Preço */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Sugestões de Preço</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <button
                  className="p-4 rounded-lg border-2 border-dashed hover:border-primary hover:bg-primary/5 transition-colors text-left"
                  onClick={() => setPrecoSimulado(calculos.sugestoes.margem30)}
                >
                  <p className="text-sm text-muted-foreground mb-1">Margem de 30%</p>
                  <p className="text-lg font-bold">{formatarMoeda(calculos.sugestoes.margem30)}</p>
                </button>
                <button
                  className="p-4 rounded-lg border-2 border-dashed hover:border-primary hover:bg-primary/5 transition-colors text-left"
                  onClick={() => setPrecoSimulado(calculos.sugestoes.margem40)}
                >
                  <p className="text-sm text-muted-foreground mb-1">Margem de 40%</p>
                  <p className="text-lg font-bold">{formatarMoeda(calculos.sugestoes.margem40)}</p>
                </button>
                <button
                  className="p-4 rounded-lg border-2 border-dashed hover:border-primary hover:bg-primary/5 transition-colors text-left"
                  onClick={() => setPrecoSimulado(calculos.sugestoes.margem50)}
                >
                  <p className="text-sm text-muted-foreground mb-1">Margem de 50%</p>
                  <p className="text-lg font-bold">{formatarMoeda(calculos.sugestoes.margem50)}</p>
                </button>
              </div>
              <p className="text-xs text-muted-foreground mt-4 text-center">
                Clique em uma sugestão para simular esse preço
              </p>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
