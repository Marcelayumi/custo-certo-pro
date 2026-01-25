import { useState, useMemo } from 'react';
import { Package, DollarSign, TrendingUp, Percent, ShoppingCart } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { StatCard } from '@/components/ui/StatCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatarMoeda, formatarPorcentagem } from '@/lib/formatters';
import { useNavigate } from 'react-router-dom';

export default function Dashboard() {
  const { dados } = useApp();
  const navigate = useNavigate();
  
  const [produtoSelecionadoId, setProdutoSelecionadoId] = useState<string>('');
  const [percentualLucro, setPercentualLucro] = useState<number>(30);
  const [taxasAdicionais, setTaxasAdicionais] = useState<number>(0);

  const produtoSelecionado = useMemo(() => 
    dados.produtos.find(p => p.id === produtoSelecionadoId),
    [dados.produtos, produtoSelecionadoId]
  );

  const fichaTecnica = useMemo(() => 
    dados.fichasTecnicas.find(f => f.produtoId === produtoSelecionadoId),
    [dados.fichasTecnicas, produtoSelecionadoId]
  );

  const calculos = useMemo(() => {
    if (!produtoSelecionado || !fichaTecnica) {
      return null;
    }

    const custoTotal = fichaTecnica.custoTotal;
    const precoVenda = produtoSelecionado.precoVenda;
    const taxaIfood = produtoSelecionado.taxaIfood;
    
    // Preço de venda sugerido baseado no percentual de lucro desejado
    const precoSugerido = custoTotal / (1 - (percentualLucro / 100) - (taxaIfood / 100) - (taxasAdicionais / 100));
    
    // Lucro bruto (antes das taxas)
    const lucroBruto = precoVenda - custoTotal;
    const margemBruta = precoVenda > 0 ? (lucroBruto / precoVenda) * 100 : 0;
    
    // Taxas
    const valorTaxaIfood = (precoVenda * taxaIfood) / 100;
    const valorTaxasAdicionais = (precoVenda * taxasAdicionais) / 100;
    const totalTaxas = valorTaxaIfood + valorTaxasAdicionais;
    
    // Lucro líquido
    const lucroLiquido = lucroBruto - totalTaxas;
    const margemLiquida = precoVenda > 0 ? (lucroLiquido / precoVenda) * 100 : 0;

    return {
      custoTotal,
      precoVenda,
      precoSugerido,
      lucroBruto,
      margemBruta,
      valorTaxaIfood,
      valorTaxasAdicionais,
      totalTaxas,
      lucroLiquido,
      margemLiquida,
    };
  }, [produtoSelecionado, fichaTecnica, percentualLucro, taxasAdicionais]);

  // Resumo geral
  const resumoGeral = useMemo(() => {
    const totalProdutos = dados.produtos.length;
    const totalIngredientes = dados.ingredientes.length;
    const produtosComFicha = dados.fichasTecnicas.length;
    
    let custoMedio = 0;
    let lucroMedio = 0;
    
    if (produtosComFicha > 0) {
      const totais = dados.fichasTecnicas.reduce((acc, ficha) => {
        const produto = dados.produtos.find(p => p.id === ficha.produtoId);
        if (produto) {
          acc.custos += ficha.custoTotal;
          acc.lucros += produto.precoVenda - ficha.custoTotal;
        }
        return acc;
      }, { custos: 0, lucros: 0 });
      
      custoMedio = totais.custos / produtosComFicha;
      lucroMedio = totais.lucros / produtosComFicha;
    }
    
    return {
      totalProdutos,
      totalIngredientes,
      produtosComFicha,
      custoMedio,
      lucroMedio,
    };
  }, [dados]);

  if (dados.produtos.length === 0) {
    return (
      <div className="space-y-6">
        <h1 className="page-header">Dashboard</h1>
        <EmptyState
          icon={Package}
          titulo="Comece cadastrando seus produtos"
          descricao="Para ver o resumo de custos e lucros, primeiro cadastre seus ingredientes e produtos."
          acao={{
            label: 'Cadastrar Ingredientes',
            onClick: () => navigate('/ingredientes'),
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <h1 className="page-header">Dashboard</h1>

      {/* Resumo Geral */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          titulo="Total de Produtos"
          valor={resumoGeral.totalProdutos.toString()}
          icon={Package}
        />
        <StatCard
          titulo="Ingredientes"
          valor={resumoGeral.totalIngredientes.toString()}
          icon={ShoppingCart}
        />
        <StatCard
          titulo="Custo Médio"
          valor={formatarMoeda(resumoGeral.custoMedio)}
          icon={DollarSign}
          variante="warning"
        />
        <StatCard
          titulo="Lucro Bruto Médio"
          valor={formatarMoeda(resumoGeral.lucroMedio)}
          icon={TrendingUp}
          variante="success"
        />
      </div>

      {/* Seletor de Produto */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Análise por Produto</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label className="input-label">Selecione o Produto</Label>
              <Select value={produtoSelecionadoId} onValueChange={setProdutoSelecionadoId}>
                <SelectTrigger className="bg-background">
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
            </div>
            
            <div>
              <Label className="input-label">Lucro Desejado (%)</Label>
              <Input
                type="number"
                value={percentualLucro}
                onChange={(e) => setPercentualLucro(Number(e.target.value))}
                min={0}
                max={100}
                className="bg-background"
              />
            </div>
            
            <div>
              <Label className="input-label">Outras Taxas (%)</Label>
              <Input
                type="number"
                value={taxasAdicionais}
                onChange={(e) => setTaxasAdicionais(Number(e.target.value))}
                min={0}
                max={100}
                className="bg-background"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Resultados */}
      {produtoSelecionado && fichaTecnica && calculos && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-slide-up">
          {/* Custos */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <DollarSign className="text-destructive" size={20} />
                Custos
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between items-center py-2 border-b border-border">
                <span className="text-muted-foreground">Custo Total do Produto</span>
                <span className="font-semibold text-destructive">{formatarMoeda(calculos.custoTotal)}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-border">
                <span className="text-muted-foreground">Preço de Venda Atual</span>
                <span className="font-semibold">{formatarMoeda(calculos.precoVenda)}</span>
              </div>
              <div className="flex justify-between items-center py-2 bg-primary/5 rounded-lg px-3">
                <span className="text-muted-foreground">Preço Sugerido ({percentualLucro}% lucro)</span>
                <span className="font-bold text-primary">{formatarMoeda(calculos.precoSugerido)}</span>
              </div>
            </CardContent>
          </Card>

          {/* Lucros e Taxas */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <TrendingUp className="text-success" size={20} />
                Lucros e Taxas
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between items-center py-2 border-b border-border">
                <span className="text-muted-foreground">Lucro Bruto</span>
                <span className="font-semibold text-success">
                  {formatarMoeda(calculos.lucroBruto)} ({formatarPorcentagem(calculos.margemBruta)})
                </span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-border">
                <span className="text-muted-foreground">Taxa iFood ({produtoSelecionado.taxaIfood}%)</span>
                <span className="font-semibold text-destructive">-{formatarMoeda(calculos.valorTaxaIfood)}</span>
              </div>
              {taxasAdicionais > 0 && (
                <div className="flex justify-between items-center py-2 border-b border-border">
                  <span className="text-muted-foreground">Outras Taxas ({taxasAdicionais}%)</span>
                  <span className="font-semibold text-destructive">-{formatarMoeda(calculos.valorTaxasAdicionais)}</span>
                </div>
              )}
              <div className="flex justify-between items-center py-2 bg-success/10 rounded-lg px-3">
                <span className="font-medium">Lucro Líquido</span>
                <span className={`font-bold ${calculos.lucroLiquido >= 0 ? 'text-success' : 'text-destructive'}`}>
                  {formatarMoeda(calculos.lucroLiquido)} ({formatarPorcentagem(calculos.margemLiquida)})
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {produtoSelecionado && !fichaTecnica && (
        <Card className="bg-warning/10 border-warning/30">
          <CardContent className="py-6">
            <div className="flex items-center gap-3">
              <Percent className="text-warning" size={24} />
              <div>
                <p className="font-medium">Ficha técnica não encontrada</p>
                <p className="text-sm text-muted-foreground">
                  Cadastre a ficha técnica deste produto para ver os cálculos de custo e lucro.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
