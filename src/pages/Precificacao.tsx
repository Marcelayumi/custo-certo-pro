import { useState, useMemo, useEffect } from 'react';
import { Calculator, TrendingUp, TrendingDown, DollarSign, Package, AlertTriangle, Clock, Edit3, Info, PackageOpen, Percent, Save, Users } from 'lucide-react';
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
import { formatarMoeda, formatarPorcentagem, getTipoProdutoLabel } from '@/lib/formatters';
import { useNavigate } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';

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
  const { vendasMensais } = useConfiguracoes();
  const { 
    custoMinutoTrabalho, 
    custoHoraTrabalho, 
    salarioProducao,
    diasProducaoMes,
    horasProducaoDia,
    atualizar: atualizarConfigNegocio,
  } = useConfiguracoesNegocio();
  
  const [produtoSelecionadoId, setProdutoSelecionadoId] = useState<string>('');
  const [precoSimulado, setPrecoSimulado] = useState<number>(0);
  const [lucroDesejadoReais, setLucroDesejadoReais] = useState<number>(0);
  const [lucroDesejadoPercent, setLucroDesejadoPercent] = useState<number>(0);
  const [taxasSimuladas, setTaxasSimuladas] = useState<TaxaSimulada[]>([]);
  const [editandoTaxas, setEditandoTaxas] = useState(false);
  
  const [custoEmbalagem, setCustoEmbalagem] = useState<number>(0);
  const [custoDescartaveis, setCustoDescartaveis] = useState<number>(0);
  
  // Mão de obra inputs
  const [salarioInput, setSalarioInput] = useState<number>(0);
  const [diasInput, setDiasInput] = useState<number>(22);
  const [horasInput, setHorasInput] = useState<number>(8);

  const custoFixoPorUnidade = vendasMensais > 0 ? totalCustosFixos / vendasMensais : 0;

  // Sync mão de obra inputs
  useEffect(() => {
    setSalarioInput(salarioProducao);
    setDiasInput(diasProducaoMes);
    setHorasInput(horasProducaoDia);
  }, [salarioProducao, diasProducaoMes, horasProducaoDia]);

  const horasMensaisCalc = diasInput * horasInput;
  const custoHoraCalc = horasMensaisCalc > 0 ? salarioInput / horasMensaisCalc : 0;
  const custoMinutoCalc = custoHoraCalc / 60;

  const maoDeObraAlterada = salarioInput !== salarioProducao || diasInput !== diasProducaoMes || horasInput !== horasProducaoDia;

  const produtoSelecionado = useMemo(() => {
    return produtos.find(p => p.id === produtoSelecionadoId);
  }, [produtos, produtoSelecionadoId]);

  const fichaTecnica = useMemo(() => 
    fichas.find(f => f.produto_id === produtoSelecionadoId),
    [fichas, produtoSelecionadoId]
  );

  const produtosValidos = useMemo(() => {
    return produtos.filter(p => {
      if (p.tipo === 'revenda') return p.custo_compra && Number(p.custo_compra) > 0;
      return fichas.some(f => f.produto_id === p.id);
    });
  }, [produtos, fichas]);

  const handleProdutoChange = (id: string) => {
    setProdutoSelecionadoId(id);
    const produto = produtos.find(p => p.id === id);
    const ficha = fichas.find(f => f.produto_id === id);
    
    if (produto) {
      setPrecoSimulado(Number(produto.preco_venda));
      setLucroDesejadoReais(0);
      setLucroDesejadoPercent(0);
      setCustoEmbalagem(ficha ? Number(ficha.custo_embalagem || 0) : 0);
      setCustoDescartaveis(0);
      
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
      
      custosVariaveis.forEach(cv => {
        const jaExiste = novasTaxas.some(t => t.nome === cv.nome);
        if (!jaExiste && cv.ativo) {
          novasTaxas.push({
            nome: cv.nome,
            tipo: cv.tipo,
            valorOriginal: 0,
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

  const custoMaoDeObra = useMemo(() => {
    if (!produtoSelecionado || produtoSelecionado.tipo === 'revenda') return 0;
    const tempoProducao = Number(produtoSelecionado.tempo_producao || 0);
    const custoTotal = tempoProducao * custoMinutoCalc;
    const rendimento = produtoSelecionado.rendimento || 1;
    return custoTotal / rendimento;
  }, [produtoSelecionado, custoMinutoCalc]);

  const custoProducaoBase = useMemo(() => {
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

  const taxasProduto = useMemo(() => {
    let totalPercentual = 0;
    let totalFixo = 0;
    taxasSimuladas.forEach(t => {
      if (t.tipo === 'percentual') totalPercentual += t.valorSimulado;
      else totalFixo += t.valorSimulado;
    });
    return { percentuais: totalPercentual, fixos: totalFixo, lista: taxasSimuladas };
  }, [taxasSimuladas]);

  const custoTotalProduto = useMemo(() => {
    return custoProducaoBase + custoMaoDeObra + custoEmbalagem + custoDescartaveis;
  }, [custoProducaoBase, custoMaoDeObra, custoEmbalagem, custoDescartaveis]);

  const handleLucroReaisChange = (valor: number) => {
    setLucroDesejadoReais(valor);
    if (custoTotalProduto > 0) {
      const precoNecessario = calcularPrecoComLucro(valor);
      const margem = precoNecessario > 0 ? (valor / precoNecessario) * 100 : 0;
      setLucroDesejadoPercent(Math.round(margem * 10) / 10);
    }
  };

  const handleLucroPercentChange = (valor: number) => {
    setLucroDesejadoPercent(valor);
    const divisor = 1 - (valor / 100) - (taxasProduto.percentuais / 100);
    if (divisor > 0) {
      const precoEstimado = (custoTotalProduto + taxasProduto.fixos) / divisor;
      const lucroEmReais = precoEstimado * (valor / 100);
      setLucroDesejadoReais(Math.round(lucroEmReais * 100) / 100);
    }
  };

  const calcularPrecoComLucro = (lucro: number) => {
    const custoMaisTaxasFixas = custoTotalProduto + lucro + taxasProduto.fixos;
    const divisor = 1 - (taxasProduto.percentuais / 100);
    if (divisor <= 0) return custoMaisTaxasFixas * 2;
    return custoMaisTaxasFixas / divisor;
  };

  const precoSugerido = useMemo(() => {
    if (lucroDesejadoReais <= 0) return 0;
    return calcularPrecoComLucro(lucroDesejadoReais);
  }, [custoTotalProduto, lucroDesejadoReais, taxasProduto]);

  const calculos = useMemo(() => {
    if (!produtoSelecionado || custoProducaoBase === 0) return null;

    const precoVendaAtual = Number(produtoSelecionado.preco_venda);
    
    const calcularLucros = (preco: number) => {
      const valorTaxasPercentuais = (preco * taxasProduto.percentuais) / 100;
      const valorTaxasFixas = taxasProduto.fixos;
      const totalTaxas = valorTaxasPercentuais + valorTaxasFixas;
      const lucroLiquido = preco - custoTotalProduto - totalTaxas;
      const margemLiquida = preco > 0 ? (lucroLiquido / preco) * 100 : 0;
      return { preco, lucroLiquido, margemLiquida, totalTaxas };
    };

    return {
      custoProducaoBase,
      custoMaoDeObra,
      custoEmbalagem,
      custoDescartaveis,
      custoTotalProduto,
      custoFixoPorUnidade,
      taxasProduto,
      atual: calcularLucros(precoVendaAtual),
      simulado: calcularLucros(precoSimulado),
      precoSugerido: precoSugerido > 0 ? calcularLucros(precoSugerido) : null,
    };
  }, [produtoSelecionado, fichaTecnica, custoProducaoBase, custoMaoDeObra, custoEmbalagem, custoDescartaveis, custoTotalProduto, precoSimulado, taxasProduto, custoFixoPorUnidade, precoSugerido]);

  const handleSalvarMaoDeObra = () => {
    atualizarConfigNegocio({
      salario_producao: salarioInput,
      dias_producao_mes: diasInput,
      horas_producao_dia: horasInput,
    });
  };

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
        <h1 className="page-header">Precificar Produto</h1>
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
      <h1 className="page-header">Precificar Produto</h1>

      {/* Mão de Obra - Configuração */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Users size={18} className="text-warning" />
            Custo da Mão de Obra (Produção)
          </CardTitle>
          <CardDescription>
            Informe o valor mensal da pessoa responsável pela produção. O sistema calcula automaticamente o custo por hora e por minuto.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <Label className="input-label">Valor mensal (salário/pró-labore)</Label>
              <InputMoeda
                value={salarioInput}
                onChange={setSalarioInput}
                className="bg-background"
              />
            </div>
            <div>
              <Label className="input-label">Dias de produção/mês</Label>
              <Input
                type="number"
                value={diasInput}
                onChange={(e) => setDiasInput(Number(e.target.value) || 0)}
                className="bg-background"
                min={1}
                max={31}
              />
            </div>
            <div>
              <Label className="input-label">Horas de produção/dia</Label>
              <Input
                type="number"
                value={horasInput}
                onChange={(e) => setHorasInput(Number(e.target.value) || 0)}
                className="bg-background"
                min={1}
                max={24}
                step="0.5"
              />
            </div>
          </div>
          
          {salarioInput > 0 && (
            <div className="grid grid-cols-2 gap-4">
              <div className="p-3 bg-warning/10 rounded-lg">
                <p className="text-xs text-muted-foreground">Valor da hora</p>
                <p className="text-lg font-bold">{formatarMoeda(custoHoraCalc)}</p>
              </div>
              <div className="p-3 bg-warning/10 rounded-lg">
                <p className="text-xs text-muted-foreground">Valor do minuto</p>
                <p className="text-lg font-bold">{formatarMoeda(custoMinutoCalc)}</p>
              </div>
            </div>
          )}

          <p className="text-xs text-muted-foreground">
            💡 Se mais de uma pessoa participa da produção, utilize como referência o maior salário ou pró-labore entre elas.
          </p>

          {maoDeObraAlterada && (
            <Button onClick={handleSalvarMaoDeObra} size="sm">
              <Save size={16} className="mr-2" />
              Salvar Configuração
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Seletor de Produto */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Analisar Produto</CardTitle>
        </CardHeader>
        <CardContent>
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
        </CardContent>
      </Card>

      {calculos && (
        <>
          {/* Composição do Custo */}
          <Card className="bg-muted/30">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Composição do Custo</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-destructive/10">
                    <DollarSign className="text-destructive" size={20} />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Ingredientes</p>
                    <p className="text-lg font-bold text-destructive">{formatarMoeda(calculos.custoProducaoBase)}</p>
                  </div>
                </div>
                
                {calculos.custoMaoDeObra > 0 && (
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-warning/10">
                      <Clock className="text-warning" size={20} />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Mão de Obra</p>
                      <p className="text-lg font-bold">{formatarMoeda(calculos.custoMaoDeObra)}</p>
                    </div>
                  </div>
                )}
                
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-muted">
                    <PackageOpen className="text-muted-foreground" size={20} />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Embalagem</p>
                    <p className="text-lg font-bold">{formatarMoeda(calculos.custoEmbalagem)}</p>
                  </div>
                </div>
                
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-muted">
                    <Package className="text-muted-foreground" size={20} />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Descartáveis</p>
                    <p className="text-lg font-bold">{formatarMoeda(calculos.custoDescartaveis)}</p>
                  </div>
                </div>
                
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-primary/10">
                    <Calculator className="text-primary" size={20} />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Custo Total</p>
                    <p className="text-lg font-bold text-primary">{formatarMoeda(calculos.custoTotalProduto)}</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t">
                <div>
                  <Label className="input-label text-xs">Custo de Embalagem (R$)</Label>
                  <InputMoeda
                    value={custoEmbalagem}
                    onChange={setCustoEmbalagem}
                    className="bg-background"
                  />
                </div>
                <div>
                  <Label className="input-label text-xs">Custo de Descartáveis (R$)</Label>
                  <InputMoeda
                    value={custoDescartaveis}
                    onChange={setCustoDescartaveis}
                    className="bg-background"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Custo Fixo - Apenas Informativo */}
          <Alert className="bg-muted/30 border-muted">
            <Info className="h-4 w-4" />
            <AlertDescription className="space-y-2">
              <p>
                <strong>Custo fixo médio por unidade:</strong> {formatarMoeda(calculos.custoFixoPorUnidade)}
              </p>
              <p className="text-sm text-muted-foreground">
                Este valor representa uma média mensal dos custos fixos. 
                Produtos baratos não precisam absorver esse valor individualmente. 
                O equilíbrio acontece pelo volume e pelo mix de vendas.
              </p>
            </AlertDescription>
          </Alert>

          {/* Taxas para Simulação */}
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
                    Taxas de cartão, iFood, etc. Usado apenas para simulação — não altera valores globais.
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

          {/* Quanto você quer lucrar? */}
          <Card className="border-primary/30">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <TrendingUp size={20} className="text-primary" />
                Quanto você quer lucrar?
              </CardTitle>
              <CardDescription>
                Defina o lucro desejado em valor ou percentual — os campos se atualizam automaticamente
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <Label className="input-label">Lucro por unidade (R$)</Label>
                  <InputMoeda
                    value={lucroDesejadoReais}
                    onChange={handleLucroReaisChange}
                    className="bg-background"
                  />
                </div>
                <div>
                  <Label className="input-label">Margem desejada (%)</Label>
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      value={lucroDesejadoPercent}
                      onChange={(e) => handleLucroPercentChange(Number(e.target.value))}
                      className="bg-background"
                      step="0.5"
                      min="0"
                    />
                    <span className="text-muted-foreground">%</span>
                  </div>
                </div>
                
                {precoSugerido > 0 && calculos.precoSugerido && (
                  <div className="p-4 bg-primary/10 rounded-lg">
                    <p className="text-sm text-muted-foreground">Preço Sugerido</p>
                    <p className="text-2xl font-bold text-primary">{formatarMoeda(precoSugerido)}</p>
                    <p className="text-sm text-muted-foreground">
                      Margem: {formatarPorcentagem(calculos.precoSugerido.margemLiquida)}
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Simulador de Preço */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Simular Preço de Venda</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div>
                  <Label className="input-label">Preço para Simulação</Label>
                  <InputMoeda
                    value={precoSimulado}
                    onChange={setPrecoSimulado}
                    className="bg-background"
                  />
                  <p className="text-xs text-muted-foreground mt-2">
                    Veja o impacto do aumento ou redução do preço no seu lucro por venda.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Comparação Atual vs Simulado */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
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
                    <span className="text-muted-foreground">Custo Total</span>
                    <span className="text-destructive">-{formatarMoeda(calculos.custoTotalProduto)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Taxas</span>
                    <span className="text-destructive">-{formatarMoeda(calculos.atual.totalTaxas)}</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t font-medium">
                    <span>💰 Sobra no seu bolso</span>
                    <span className={calculos.atual.lucroLiquido >= 0 ? 'text-success' : 'text-destructive'}>
                      {formatarMoeda(calculos.atual.lucroLiquido)} ({formatarPorcentagem(calculos.atual.margemLiquida)})
                    </span>
                  </div>
                </div>
                {calculos.atual.lucroLiquido < 0 && (
                  <Alert className="bg-destructive/10 border-destructive/30">
                    <AlertTriangle className="h-4 w-4 text-destructive" />
                    <AlertDescription className="text-destructive text-sm">
                      Este produto está dando prejuízo!
                    </AlertDescription>
                  </Alert>
                )}
                {calculos.atual.lucroLiquido >= 0 && calculos.atual.lucroLiquido < 2 && (
                  <Alert className="bg-warning/10 border-warning/30">
                    <Info className="h-4 w-4 text-warning" />
                    <AlertDescription className="text-warning text-sm">
                      Este produto tem lucro baixo, mas pode ser estratégico para atrair clientes.
                    </AlertDescription>
                  </Alert>
                )}
              </CardContent>
            </Card>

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
                    <span className="text-muted-foreground">Custo Total</span>
                    <span className="text-destructive">-{formatarMoeda(calculos.custoTotalProduto)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Taxas</span>
                    <span className="text-destructive">-{formatarMoeda(calculos.simulado.totalTaxas)}</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t font-medium">
                    <span>💰 Sobra no seu bolso</span>
                    <span className={calculos.simulado.lucroLiquido >= 0 ? 'text-success' : 'text-destructive'}>
                      {formatarMoeda(calculos.simulado.lucroLiquido)} ({formatarPorcentagem(calculos.simulado.margemLiquida)})
                    </span>
                  </div>
                </div>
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
                {calculos.simulado.lucroLiquido < 0 && (
                  <Alert className="bg-destructive/10 border-destructive/30">
                    <AlertTriangle className="h-4 w-4 text-destructive" />
                    <AlertDescription className="text-destructive text-sm">
                      Este preço resultaria em prejuízo!
                    </AlertDescription>
                  </Alert>
                )}
              </CardContent>
            </Card>
          </div>

          {(calculos.taxasProduto.percentuais > 0 || calculos.taxasProduto.fixos > 0) && (
            <Card className="bg-muted/30">
              <CardContent className="py-4">
                <div className="flex items-center gap-2 text-sm">
                  <span className="text-muted-foreground">Taxas aplicadas:</span>
                  {calculos.taxasProduto.percentuais > 0 && (
                    <Badge variant="outline">{calculos.taxasProduto.percentuais}%</Badge>
                  )}
                  {calculos.taxasProduto.fixos > 0 && (
                    <Badge variant="outline">{formatarMoeda(calculos.taxasProduto.fixos)} fixo</Badge>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
