import { useState, useMemo, useEffect } from 'react';
import { Calculator, TrendingUp, TrendingDown, DollarSign, Package, AlertTriangle, CircleDollarSign, Clock, Edit3 } from 'lucide-react';
import { useProdutos } from '@/hooks/useProdutos';
import { useFichasTecnicas } from '@/hooks/useFichasTecnicas';
import { useCustosFixos, useCustosVariaveis, useConfiguracoes } from '@/hooks/useCustos';
import { useConfiguracoesNegocio } from '@/hooks/useConfiguracoesNegocio';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { EmptyState } from '@/components/ui/EmptyState';
import { InputMoeda } from '@/components/ui/InputMoeda';
import { formatarMoeda, formatarPorcentagem, arredondarPreco, getTipoProdutoLabel } from '@/lib/formatters';
import { useNavigate } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Button } from '@/components/ui/button';

interface TaxaSimulada {
  nome: string;
  tipo: string;
  valorOriginal: number;
  valorSimulado: number;
}

export default function Precificacao() {
  const navigate = useNavigate();
  const { produtos, isLoading: loadingProdutos } = useProdutos();
  const { fichas, isLoading: loadingFichas } = useFichasTecnicas();
  const { totalCustosFixos } = useCustosFixos();
  const { custosVariaveis } = useCustosVariaveis();
  const { vendasMensais, fatorPopular, fatorMedio, fatorPremium } = useConfiguracoes();
  const { custoMinutoTrabalho } = useConfiguracoesNegocio();
  
  const [produtoSelecionadoId, setProdutoSelecionadoId] = useState<string>('');
  const [precoSimulado, setPrecoSimulado] = useState<number>(0);
  const [taxasSimuladas, setTaxasSimuladas] = useState<TaxaSimulada[]>([]);
  const [editandoTaxas, setEditandoTaxas] = useState(false);

  const custoFixoPorUnidade = vendasMensais > 0 ? totalCustosFixos / vendasMensais : 0;

  const produtoSelecionado = useMemo(() => {
    const prod = produtos.find(p => p.id === produtoSelecionadoId);
    return prod;
  }, [produtos, produtoSelecionadoId]);

  const fichaTecnica = useMemo(() => 
    fichas.find(f => f.produto_id === produtoSelecionadoId),
    [fichas, produtoSelecionadoId]
  );

  // Produtos válidos para precificação
  const produtosValidos = useMemo(() => {
    return produtos.filter(p => {
      if (p.tipo === 'revenda') return p.custo_compra && Number(p.custo_compra) > 0;
      return fichas.some(f => f.produto_id === p.id);
    });
  }, [produtos, fichas]);

  // Quando selecionar produto, carregar taxas do produto
  const handleProdutoChange = (id: string) => {
    setProdutoSelecionadoId(id);
    const produto = produtos.find(p => p.id === id);
    if (produto) {
      setPrecoSimulado(Number(produto.preco_venda));
      
      // Carregar taxas vinculadas ao produto
      const taxasVinculadas = produto.produtos_taxas || [];
      const novasTaxas: TaxaSimulada[] = [];
      
      taxasVinculadas.forEach(t => {
        const taxa = t.custos_variaveis;
        if (taxa) {
          novasTaxas.push({
            nome: taxa.nome,
            tipo: taxa.tipo,
            valorOriginal: Number(taxa.valor),
            valorSimulado: Number(taxa.valor),
          });
        }
      });
      
      // Adicionar todas as taxas disponíveis que não estão vinculadas
      custosVariaveis.forEach(cv => {
        const jaExiste = novasTaxas.some(t => t.nome === cv.nome);
        if (!jaExiste && cv.ativo) {
          novasTaxas.push({
            nome: cv.nome,
            tipo: cv.tipo,
            valorOriginal: 0, // Não está vinculada
            valorSimulado: 0,
          });
        }
      });
      
      setTaxasSimuladas(novasTaxas);
    }
  };

  const atualizarTaxaSimulada = (nome: string, novoValor: number) => {
    setTaxasSimuladas(prev => prev.map(t => 
      t.nome === nome ? { ...t, valorSimulado: novoValor } : t
    ));
  };

  // Calcular custo de mão de obra
  const custoMaoDeObra = useMemo(() => {
    if (!produtoSelecionado || produtoSelecionado.tipo === 'revenda') return 0;
    
    const tempoProducao = Number(produtoSelecionado.tempo_producao || 0);
    const custoTotal = tempoProducao * custoMinutoTrabalho;
    const rendimento = produtoSelecionado.rendimento || 1;
    
    return custoTotal / rendimento;
  }, [produtoSelecionado, custoMinutoTrabalho]);

  // Calcular custo de produção
  const custoProducao = useMemo(() => {
    if (!produtoSelecionado) return 0;
    
    if (produtoSelecionado.tipo === 'revenda') {
      return Number(produtoSelecionado.custo_compra || 0);
    }
    
    if (fichaTecnica) {
      const rendimento = produtoSelecionado.rendimento || 1;
      return Number(fichaTecnica.custo_total) / rendimento;
    }
    
    return 0;
  }, [produtoSelecionado, fichaTecnica]);

  // Taxas do produto (usando valores simulados)
  const taxasProduto = useMemo(() => {
    let totalPercentual = 0;
    let totalFixo = 0;
    
    taxasSimuladas.forEach(t => {
      if (t.tipo === 'percentual') {
        totalPercentual += t.valorSimulado;
      } else {
        totalFixo += t.valorSimulado;
      }
    });
    
    return { percentuais: totalPercentual, fixos: totalFixo, lista: taxasSimuladas };
  }, [taxasSimuladas]);

  const calculos = useMemo(() => {
    if (!produtoSelecionado || custoProducao === 0) return null;

    const precoVendaAtual = Number(produtoSelecionado.preco_venda);
    
    // Custo total incluindo mão de obra
    const custoProducaoTotal = custoProducao + custoMaoDeObra;
    
    // Função para calcular lucros
    const calcularLucros = (preco: number) => {
      const valorTaxasPercentuais = (preco * taxasProduto.percentuais) / 100;
      const valorTaxasFixas = taxasProduto.fixos;
      const totalTaxas = valorTaxasPercentuais + valorTaxasFixas;
      
      const lucroBruto = preco - custoProducaoTotal;
      const lucroLiquido = preco - custoProducaoTotal - totalTaxas - custoFixoPorUnidade;
      const margemBruta = preco > 0 ? (lucroBruto / preco) * 100 : 0;
      const margemLiquida = preco > 0 ? (lucroLiquido / preco) * 100 : 0;
      
      return {
        preco,
        lucroBruto,
        lucroLiquido,
        margemBruta,
        margemLiquida,
        totalTaxas,
      };
    };

    // Preço mínimo (não ter prejuízo)
    const custoTotal = custoProducaoTotal + taxasProduto.fixos + custoFixoPorUnidade;
    const precoMinimo = taxasProduto.percentuais < 100 
      ? custoTotal / (1 - taxasProduto.percentuais / 100)
      : custoTotal * 2;

    // Preços sustentáveis (markup) - aplicado sobre custo TOTAL (produção + mão de obra + fixo rateado)
    const custoBase = custoProducaoTotal + custoFixoPorUnidade;
    const precoPopularRaw = custoBase * fatorPopular;
    const precoMedioRaw = custoBase * fatorMedio;
    const precoPremiumRaw = custoBase * fatorPremium;
    
    // Garantir que sugestão nunca seja menor que preço mínimo
    const precoPopular = Math.max(precoPopularRaw, precoMinimo);
    const precoMedio = Math.max(precoMedioRaw, precoMinimo);
    const precoPremium = Math.max(precoPremiumRaw, precoMinimo);

    // Preços ideais (psicológicos) - também respeitam preço mínimo
    const precoIdealPopular = Math.max(arredondarPreco(precoPopular), precoMinimo);
    const precoIdealMedio = Math.max(arredondarPreco(precoMedio), precoMinimo);
    const precoIdealPremium = Math.max(arredondarPreco(precoPremium), precoMinimo);

    return {
      custoProducao: custoProducaoTotal,
      custoMaoDeObra,
      custoFixoPorUnidade,
      taxasProduto,
      atual: calcularLucros(precoVendaAtual),
      simulado: calcularLucros(precoSimulado),
      precoMinimo,
      sugestoes: {
        popular: { sustentavel: precoPopular, ideal: precoIdealPopular },
        medio: { sustentavel: precoMedio, ideal: precoIdealMedio },
        premium: { sustentavel: precoPremium, ideal: precoIdealPremium },
      },
    };
  }, [produtoSelecionado, fichaTecnica, custoProducao, custoMaoDeObra, precoSimulado, taxasProduto, custoFixoPorUnidade, fatorPopular, fatorMedio, fatorPremium]);

  const isLoading = loadingProdutos || loadingFichas;

  if (isLoading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (produtosValidos.length === 0) {
    return (
      <div className="space-y-6 animate-fade-in">
        <h1 className="page-header">Precificação</h1>
        <EmptyState
          icon={Calculator}
          titulo="Nenhum produto pronto para precificar"
          descricao="Para calcular a precificação, cadastre a ficha técnica dos seus produtos ou o custo de compra para produtos de revenda."
          acao={{
            label: 'Criar Ficha Técnica',
            onClick: () => navigate('/fichas-tecnicas'),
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
          <CardTitle className="text-lg">Analisar Produto</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label className="input-label">Produto</Label>
              <Select value={produtoSelecionadoId} onValueChange={handleProdutoChange}>
                <SelectTrigger className="bg-background">
                  <SelectValue placeholder="Escolha um produto" />
                </SelectTrigger>
                <SelectContent className="bg-popover border shadow-lg">
                  {produtosValidos.map((produto) => (
                    <SelectItem key={produto.id} value={produto.id}>
                      <div className="flex items-center gap-2">
                        <span>{produto.nome}</span>
                        <Badge variant="outline" className="text-xs">
                          {getTipoProdutoLabel(produto.tipo).split(' ')[0]}
                        </Badge>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            {produtoSelecionadoId && (
              <div>
                <Label className="input-label">Simular Preço de Venda</Label>
                <InputMoeda
                  value={precoSimulado}
                  onChange={setPrecoSimulado}
                  className="bg-background"
                />
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {calculos && (
        <>
          {/* Taxas Editáveis para Simulação */}
          {taxasSimuladas.length > 0 && (
            <Collapsible open={editandoTaxas} onOpenChange={setEditandoTaxas}>
              <Card>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Edit3 size={18} />
                      Taxas para Simulação
                    </CardTitle>
                    <CollapsibleTrigger asChild>
                      <Button variant="ghost" size="sm">
                        {editandoTaxas ? 'Fechar' : 'Editar Taxas'}
                      </Button>
                    </CollapsibleTrigger>
                  </div>
                  <CardDescription>
                    Ajuste as taxas para simular diferentes cenários (delivery, balcão, etc). As alterações não afetam os valores globais.
                  </CardDescription>
                </CardHeader>
                <CollapsibleContent>
                  <CardContent className="pt-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {taxasSimuladas.map((taxa) => (
                        <div key={taxa.nome} className="flex items-center gap-2 p-3 bg-muted/30 rounded-lg">
                          <div className="flex-1">
                            <p className="text-sm font-medium">{taxa.nome}</p>
                            <p className="text-xs text-muted-foreground">
                              Original: {taxa.tipo === 'percentual' ? `${taxa.valorOriginal}%` : formatarMoeda(taxa.valorOriginal)}
                            </p>
                          </div>
                          <Input
                            type="number"
                            value={taxa.valorSimulado}
                            onChange={(e) => atualizarTaxaSimulada(taxa.nome, Number(e.target.value))}
                            className="w-20 bg-background"
                            step="0.1"
                            min="0"
                          />
                          <span className="text-sm text-muted-foreground w-6">
                            {taxa.tipo === 'percentual' ? '%' : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </CollapsibleContent>
              </Card>
            </Collapsible>
          )}

          {/* Resumo de Custos */}
          <Card className="bg-muted/30">
            <CardContent className="py-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-destructive/10">
                    <DollarSign className="text-destructive" size={20} />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Custo de Produção</p>
                    <p className="text-lg font-bold text-destructive">{formatarMoeda(custoProducao)}</p>
                  </div>
                </div>
                {custoMaoDeObra > 0 && (
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-warning/10">
                      <Clock className="text-warning" size={20} />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Mão de Obra</p>
                      <p className="text-lg font-bold">{formatarMoeda(custoMaoDeObra)}</p>
                    </div>
                  </div>
                )}
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-warning/10">
                    <CircleDollarSign className="text-warning" size={20} />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Custo Fixo/Un</p>
                    <p className="text-lg font-bold">{formatarMoeda(calculos.custoFixoPorUnidade)}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-muted">
                    <Calculator className="text-muted-foreground" size={20} />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Taxas</p>
                    <p className="text-sm">
                      {calculos.taxasProduto.percentuais > 0 && `${calculos.taxasProduto.percentuais}%`}
                      {calculos.taxasProduto.fixos > 0 && ` + ${formatarMoeda(calculos.taxasProduto.fixos)}`}
                      {calculos.taxasProduto.percentuais === 0 && calculos.taxasProduto.fixos === 0 && 'Nenhuma'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-destructive/20">
                    <AlertTriangle className="text-destructive" size={20} />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Preço Mínimo</p>
                    <p className="text-lg font-bold text-destructive">{formatarMoeda(calculos.precoMinimo)}</p>
                  </div>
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
                
                {calculos.atual.preco < calculos.precoMinimo && (
                  <div className="p-2 bg-destructive/10 rounded-lg text-center text-sm text-destructive font-medium">
                    ⚠️ Abaixo do preço mínimo!
                  </div>
                )}
                
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Lucro Bruto</span>
                    <span className={calculos.atual.lucroBruto >= 0 ? 'text-success' : 'text-destructive'}>
                      {formatarMoeda(calculos.atual.lucroBruto)} ({formatarPorcentagem(calculos.atual.margemBruta)})
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Taxas</span>
                    <span className="text-destructive">-{formatarMoeda(calculos.atual.totalTaxas)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Custo Fixo</span>
                    <span className="text-destructive">-{formatarMoeda(custoFixoPorUnidade)}</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t font-medium">
                    <span>Sobra no seu bolso</span>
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
                
                {calculos.simulado.preco < calculos.precoMinimo && (
                  <div className="p-2 bg-destructive/10 rounded-lg text-center text-sm text-destructive font-medium">
                    ⚠️ Abaixo do preço mínimo!
                  </div>
                )}
                
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Lucro Bruto</span>
                    <span className={calculos.simulado.lucroBruto >= 0 ? 'text-success' : 'text-destructive'}>
                      {formatarMoeda(calculos.simulado.lucroBruto)} ({formatarPorcentagem(calculos.simulado.margemBruta)})
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Taxas</span>
                    <span className="text-destructive">-{formatarMoeda(calculos.simulado.totalTaxas)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Custo Fixo</span>
                    <span className="text-destructive">-{formatarMoeda(custoFixoPorUnidade)}</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t font-medium">
                    <span>Sobra no seu bolso</span>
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
                            +{formatarMoeda(calculos.simulado.lucroLiquido - calculos.atual.lucroLiquido)} por venda
                          </span>
                        </>
                      ) : (
                        <>
                          <TrendingDown className="text-destructive" size={16} />
                          <span className="text-destructive font-medium">
                            {formatarMoeda(calculos.simulado.lucroLiquido - calculos.atual.lucroLiquido)} por venda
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
              <CardDescription>
                Preços calculados com base no seu custo de produção e fatores de mercado configurados
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Popular */}
                <div className="p-4 rounded-xl bg-muted/50 border border-border">
                  <div className="flex items-center justify-between mb-3">
                    <Badge variant="outline" className="text-xs">Popular</Badge>
                    <span className="text-xs text-muted-foreground">×{fatorPopular}</span>
                  </div>
                  <div className="space-y-2">
                    <div>
                      <p className="text-xs text-muted-foreground">Sustentável</p>
                      <p className="text-lg font-semibold">{formatarMoeda(calculos.sugestoes.popular.sustentavel)}</p>
                    </div>
                    <div className="pt-2 border-t">
                      <p className="text-xs text-muted-foreground">Ideal (psicológico)</p>
                      <p className="text-xl font-bold text-primary">{formatarMoeda(calculos.sugestoes.popular.ideal)}</p>
                    </div>
                  </div>
                </div>

                {/* Médio */}
                <div className="p-4 rounded-xl bg-primary/5 border border-primary/30">
                  <div className="flex items-center justify-between mb-3">
                    <Badge className="bg-primary text-xs">Médio</Badge>
                    <span className="text-xs text-muted-foreground">×{fatorMedio}</span>
                  </div>
                  <div className="space-y-2">
                    <div>
                      <p className="text-xs text-muted-foreground">Sustentável</p>
                      <p className="text-lg font-semibold">{formatarMoeda(calculos.sugestoes.medio.sustentavel)}</p>
                    </div>
                    <div className="pt-2 border-t">
                      <p className="text-xs text-muted-foreground">Ideal (psicológico)</p>
                      <p className="text-xl font-bold text-primary">{formatarMoeda(calculos.sugestoes.medio.ideal)}</p>
                    </div>
                  </div>
                </div>

                {/* Premium */}
                <div className="p-4 rounded-xl bg-muted/50 border border-border">
                  <div className="flex items-center justify-between mb-3">
                    <Badge variant="outline" className="text-xs">Premium</Badge>
                    <span className="text-xs text-muted-foreground">×{fatorPremium}</span>
                  </div>
                  <div className="space-y-2">
                    <div>
                      <p className="text-xs text-muted-foreground">Sustentável</p>
                      <p className="text-lg font-semibold">{formatarMoeda(calculos.sugestoes.premium.sustentavel)}</p>
                    </div>
                    <div className="pt-2 border-t">
                      <p className="text-xs text-muted-foreground">Ideal (psicológico)</p>
                      <p className="text-xl font-bold text-primary">{formatarMoeda(calculos.sugestoes.premium.ideal)}</p>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
