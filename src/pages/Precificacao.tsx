import { useState, useMemo, useEffect } from 'react';
import { Calculator, TrendingUp, TrendingDown, DollarSign, Package, AlertTriangle, Clock, Edit3, Info, PackageOpen, Save, Users, ToggleLeft } from 'lucide-react';
import { useProductCatalog } from '@/hooks/useProductCatalog';
import { isProductsApiMode } from '@/hooks/useProducts';
import { loadProductTaxaIds, useProductTaxasCatalogo } from '@/hooks/useProductTaxas';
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
import { Switch } from '@/components/ui/switch';

interface TaxaSimulada {
  nome: string;
  tipo: string;
  valorOriginal: number;
  valorSimulado: number;
}

export default function Precificacao() {
  const navigate = useNavigate();
  const {
    produtos,
    fichas,
    isLoading: loadingCatalog,
    dataSource: productsDataSource,
  } = useProductCatalog('precificacao');
  const { data: taxasVendaApi = [] } = useProductTaxasCatalogo();
  const apiMode = isProductsApiMode();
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
  const [incluirCustoFixo, setIncluirCustoFixo] = useState(false);
  
  // Mão de obra inputs
  const [salarioInput, setSalarioInput] = useState<number>(0);
  const [diasInput, setDiasInput] = useState<number>(22);
  const [horasInput, setHorasInput] = useState<number>(8);

  const custoFixoPorUnidade = vendasMensais > 0 ? totalCustosFixos / vendasMensais : 0;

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

  const isRevenda = produtoSelecionado?.tipo === 'revenda';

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

  const aplicarTaxasAoProduto = async (produtoId: string, produto: (typeof produtos)[0]) => {
    const novasTaxas: TaxaSimulada[] = [];

    if (apiMode) {
      try {
        const taxaIds = await loadProductTaxaIds(produtoId);
        taxaIds.forEach((taxaId) => {
          const taxa = taxasVendaApi.find((t) => t.id === taxaId);
          if (taxa) {
            novasTaxas.push({
              nome: taxa.nome,
              tipo: taxa.tipo,
              valorOriginal: Number(taxa.valor),
              valorSimulado: Number(taxa.valor),
            });
          }
        });
      } catch {
        /* taxas opcionais na simulação */
      }
    } else {
      const taxasVinculadas = produto.produtos_taxas || [];
      taxasVinculadas.forEach((t) => {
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
    }

    custosVariaveis.forEach((cv) => {
      if (cv.tipo === 'percentual' && cv.ativo) {
        const jaExiste = novasTaxas.some((t) => t.nome === cv.nome);
        if (!jaExiste) {
          novasTaxas.push({
            nome: cv.nome,
            tipo: cv.tipo,
            valorOriginal: 0,
            valorSimulado: 0,
          });
        }
      }
    });

    setTaxasSimuladas(novasTaxas);
  };

  const handleProdutoChange = (id: string) => {
    setProdutoSelecionadoId(id);
    const produto = produtos.find((p) => p.id === id);

    if (produto) {
      setPrecoSimulado(Number(produto.preco_venda));
      setLucroDesejadoReais(0);
      setLucroDesejadoPercent(0);
      void aplicarTaxasAoProduto(id, produto);
    }
  };

  const atualizarTaxaSimulada = (nome: string, novoValor: number) => {
    setTaxasSimuladas(prev => prev.map(t => 
      t.nome === nome ? { ...t, valorSimulado: novoValor } : t
    ));
  };

  const custoEmbalagem = useMemo(() => {
    if (!fichaTecnica) return 0;
    return Number(fichaTecnica.custo_embalagem || 0);
  }, [fichaTecnica]);

  const custoMaoDeObra = useMemo(() => {
    if (!produtoSelecionado || produtoSelecionado.tipo === 'revenda') return 0;
    // Tempo de produção em minutos vem da ficha técnica; se não houver, cai para 0
    const tempoProducaoMin = fichaTecnica
      ? Number(
          (fichaTecnica as { produtos?: { tempo_producao?: number } }).produtos?.tempo_producao ??
            produtoSelecionado.tempo_producao ??
            0
        )
      : Number(produtoSelecionado.tempo_producao ?? 0);
    if (tempoProducaoMin <= 0) return 0;
    const custoTotal = tempoProducaoMin * custoMinutoCalc;
    const rendimento = produtoSelecionado.rendimento || 1;
    return custoTotal / rendimento;
  }, [produtoSelecionado, fichaTecnica, custoMinutoCalc]);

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
    return custoProducaoBase + custoMaoDeObra + custoEmbalagem;
  }, [custoProducaoBase, custoMaoDeObra, custoEmbalagem]);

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
      const custoBase = custoTotalProduto + (incluirCustoFixo ? custoFixoPorUnidade : 0);
      const lucroLiquido = preco - custoBase - totalTaxas;
      const margemLiquida = preco > 0 ? (lucroLiquido / preco) * 100 : 0;
      return { preco, lucroLiquido, margemLiquida, totalTaxas };
    };

    return {
      custoProducaoBase,
      custoMaoDeObra,
      custoEmbalagem,
      custoTotalProduto,
      custoFixoPorUnidade,
      taxasProduto,
      atual: calcularLucros(precoVendaAtual),
      simulado: calcularLucros(precoSimulado),
      precoSugerido: precoSugerido > 0 ? calcularLucros(precoSugerido) : null,
    };
  }, [produtoSelecionado, fichaTecnica, custoProducaoBase, custoMaoDeObra, custoEmbalagem, custoTotalProduto, precoSimulado, taxasProduto, custoFixoPorUnidade, precoSugerido, incluirCustoFixo]);

  const handleSalvarMaoDeObra = () => {
    atualizarConfigNegocio({
      salario_producao: salarioInput,
      dias_producao_mes: diasInput,
      horas_producao_dia: horasInput,
    });
  };

  const isLoading = loadingCatalog;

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
          titulo="Nenhum produto para precificar"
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
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
        <h1 className="page-header mb-0">Precificar Produto</h1>
        {productsDataSource === 'api' && (
          <Badge variant="outline" className="w-fit border-success/40 text-success">
            Catálogo: API Java
          </Badge>
        )}
        {productsDataSource === 'supabase' && (
          <Badge variant="outline" className="w-fit border-muted-foreground/40 text-muted-foreground">
            Catálogo: Supabase
          </Badge>
        )}
      </div>

      {/* Mão de Obra */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Users size={18} className="text-warning" />
            Custo da Mão de Obra (Produção)
          </CardTitle>
          <CardDescription>
            Quanto você paga por mês pelo trabalho na produção. O valor da hora e do minuto é usado na precificação dos produtos produzidos: multiplicamos o tempo de produção (informado na ficha técnica) pelo custo do minuto.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {isRevenda && (
            <Alert className="bg-muted/30 border-dashed text-xs">
              <Info className="h-4 w-4" />
              <AlertDescription className="text-xs text-muted-foreground">
                O produto selecionado é <strong>comprado para revenda</strong>. O custo de mão de obra não é somado a este produto,
                mas essas informações são importantes para os produtos que você <strong>produz</strong>.
              </AlertDescription>
            </Alert>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <Label className="input-label">Quanto você paga por mês</Label>
              <InputMoeda value={salarioInput} onChange={setSalarioInput} className="bg-background" />
              <p className="text-[11px] text-muted-foreground mt-1">
                Considere salário, pró-labore ou valor que você tira pelo trabalho na produção.
              </p>
            </div>
            <div>
              <Label className="input-label">Dias de produção por mês</Label>
              <Input
                type="number"
                value={diasInput}
                onChange={(e) => setDiasInput(Number(e.target.value) || 0)}
                className="bg-background"
                min={1}
                max={31}
              />
              <p className="text-[11px] text-muted-foreground mt-1">
                Considere apenas os dias em que você realmente produz.
              </p>
            </div>
            <div>
              <Label className="input-label">Horas de produção por dia</Label>
              <Input
                type="number"
                value={horasInput}
                onChange={(e) => setHorasInput(Number(e.target.value) || 0)}
                className="bg-background"
                min={1}
                max={24}
                step="0.5"
              />
              <p className="text-[11px] text-muted-foreground mt-1">
                Informe apenas as horas em que você está de fato produzindo.
              </p>
            </div>
          </div>
          
          {salarioInput > 0 && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div className="p-3 bg-warning/10 rounded-lg">
                  <p className="text-xs text-muted-foreground">Custo da sua hora de produção</p>
                  <p className="text-lg font-bold">{formatarMoeda(custoHoraCalc)}</p>
                </div>
                <div className="p-3 bg-warning/10 rounded-lg">
                  <p className="text-xs text-muted-foreground">Custo do minuto de produção</p>
                  <p className="text-lg font-bold">{formatarMoeda(custoMinutoCalc)}</p>
                  <p className="text-[11px] text-muted-foreground mt-1">Usado na precificação: tempo da ficha × este valor</p>
                </div>
              </div>
              {!isRevenda && produtoSelecionado && fichaTecnica && Number((fichaTecnica as any).produtos?.tempo_producao ?? (fichaTecnica as any).tempo_producao ?? 0) > 0 && (
                <p className="text-xs text-warning/90 bg-warning/10 rounded-lg p-2">
                  O produto selecionado tem <strong>{(fichaTecnica as any).produtos?.tempo_producao ?? (fichaTecnica as any).tempo_producao ?? 0} min</strong> de produção na ficha técnica. Esse tempo está sendo considerado no custo da precificação.
                </p>
              )}
            </>
          )}

          <p className="text-xs text-muted-foreground">
            💡 Se mais de uma pessoa participa da produção, use como referência o maior salário ou pró-labore entre elas.
          </p>

          {maoDeObraAlterada && (
            <Button onClick={handleSalvarMaoDeObra} size="sm">
              <Save size={16} className="mr-2" />
              Salvar configuração de mão de obra
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Seletor de Produto */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Precificar Produto</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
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

              {produtoSelecionado && (
                <Card className="bg-muted/40 border-dashed">
                  <CardContent className="py-3 text-xs text-muted-foreground space-y-1">
                    <p className="flex items-center justify-between">
                      <span>Tipo do produto:</span>
                      <span className="font-medium">
                        {getTipoProdutoLabel(produtoSelecionado.tipo)}
                      </span>
                    </p>
                    <p className="flex items-center justify-between">
                      <span>Preço atual cadastrado:</span>
                      <span className="font-medium">
                        {formatarMoeda(Number(produtoSelecionado.preco_venda || 0))}
                      </span>
                    </p>
                    <p className="flex items-center justify-between">
                      <span>Base de custo usada:</span>
                      <span className="font-medium">
                        {produtoSelecionado.tipo === 'revenda'
                          ? 'Custo de compra informado'
                          : fichaTecnica
                          ? 'Ficha técnica cadastrada'
                          : 'Aguardando ficha técnica'}
                      </span>
                    </p>
                    {Number(produtoSelecionado.preco_venda || 0) === 0 && (
                      <p className="mt-1 text-warning">
                        Este produto ainda não tem preço de venda cadastrado. Use a simulação para definir um preço inicial.
                      </p>
                    )}
                  </CardContent>
                </Card>
              )}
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
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {/* Ingredientes ou Custo de Compra */}
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-destructive/10">
                    <DollarSign className="text-destructive" size={20} />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {produtoSelecionado?.tipo === 'revenda' ? 'Custo de Compra' : 'Ingredientes'}
                    </p>
                    <p className="text-lg font-bold text-destructive">{formatarMoeda(calculos.custoProducaoBase)}</p>
                  </div>
                </div>

                {/* Embalagens */}
                {calculos.custoEmbalagem > 0 && (
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-muted">
                      <PackageOpen className="text-muted-foreground" size={20} />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Embalagens</p>
                      <p className="text-lg font-bold">{formatarMoeda(calculos.custoEmbalagem)}</p>
                    </div>
                  </div>
                )}

                {/* Tempo de produção (apenas produtos produzidos; revenda não exibe) */}
                {calculos.custoMaoDeObra > 0 && (() => {
                  const tempoMin = fichaTecnica ? Number((fichaTecnica as any).produtos?.tempo_producao ?? (fichaTecnica as any).tempo_producao ?? 0) : 0;
                  const rend = produtoSelecionado?.rendimento || 1;
                  return (
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-warning/10">
                        <Clock className="text-warning" size={20} />
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Tempo de produção</p>
                        <p className="text-lg font-bold">{formatarMoeda(calculos.custoMaoDeObra)}</p>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          {tempoMin} min × {formatarMoeda(custoMinutoCalc)}/min
                          {rend > 1 ? ` ÷ ${rend} un` : ''}
                        </p>
                        <p className="text-[10px] text-muted-foreground/80 mt-0.5">
                          Tempo da ficha técnica × custo por minuto da produção.
                        </p>
                      </div>
                    </div>
                  );
                })()}

                {/* Custo Total */}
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
            </CardContent>
          </Card>

          {/* Custo Fixo - Informativo */}
          <Alert className="bg-muted/30 border-muted">
            <Info className="h-4 w-4" />
            <AlertDescription className="space-y-3">
              <p>
                <strong>Custo fixo médio por unidade:</strong> {formatarMoeda(calculos.custoFixoPorUnidade)}
              </p>
              <p className="text-sm text-muted-foreground">
                Este valor é uma média dos seus custos fixos (aluguel, contas, etc.) dividido pela quantidade média vendida.
                Produtos baratos não precisam absorver tudo sozinhos — o equilíbrio vem do volume e do mix de vendas.
              </p>
              <div className="flex items-center gap-3 pt-1">
                <Switch
                  checked={incluirCustoFixo}
                  onCheckedChange={setIncluirCustoFixo}
                />
                <Label className="text-sm font-medium cursor-pointer" onClick={() => setIncluirCustoFixo(!incluirCustoFixo)}>
                  Incluir custo fixo médio por unidade na simulação
                </Label>
              </div>
              <p className="text-xs text-muted-foreground">
                Ativado: o preço ajuda a cobrir também aluguel, contas e demais custos fixos. Desativado: você vê apenas o custo direto da venda.
              </p>
              {incluirCustoFixo && (
                <p className="text-xs text-success">
                  ✅ Custo fixo de {formatarMoeda(calculos.custoFixoPorUnidade)} incluído no cálculo de lucro.
                </p>
              )}
            </AlertDescription>
          </Alert>

          {/* Taxas para Simulação — Apenas taxas de venda */}
          {taxasSimuladas.length > 0 && (
            <Collapsible open={editandoTaxas} onOpenChange={setEditandoTaxas}>
              <Card>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Edit3 size={18} />
                      Taxas de Venda para Simulação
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
                Defina o lucro desejado em valor ou em percentual. Você pode preencher <strong>apenas um</strong> deles — o outro é calculado automaticamente.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <Label className="input-label">Lucro por unidade (R$)</Label>
                  <InputMoeda value={lucroDesejadoReais} onChange={handleLucroReaisChange} className="bg-background" />
                  <p className="text-[11px] text-muted-foreground mt-1">
                    Quanto você quer que sobre por unidade vendida, já depois de pagar custos e taxas.
                  </p>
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
                  <p className="text-[11px] text-muted-foreground mt-1">
                    Percentual do preço que você quer que vire lucro. Se mudar aqui, o lucro em reais é atualizado.
                  </p>
                </div>
                
                {precoSugerido > 0 && calculos.precoSugerido && (
                  <div className="p-4 bg-primary/10 rounded-lg">
                    <p className="text-sm text-muted-foreground">Preço sugerido (com base no lucro/margem desejados)</p>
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
                  <Label className="input-label">Preço para simular</Label>
                  <InputMoeda value={precoSimulado} onChange={setPrecoSimulado} className="bg-background" />
                  <p className="text-xs text-muted-foreground mt-2">
                    Digite um preço para comparar com o atual e veja o impacto no lucro por venda.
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
                    <span>💰 {incluirCustoFixo ? 'Lucro líquido por unidade' : 'Sobra no seu bolso (antes dos custos fixos)'}</span>
                    <span className={calculos.atual.lucroLiquido >= 0 ? 'text-success' : 'text-destructive'}>
                      {formatarMoeda(calculos.atual.lucroLiquido)} ({formatarPorcentagem(calculos.atual.margemLiquida)})
                    </span>
                  </div>
                  {!incluirCustoFixo && (
                    <p className="text-xs text-warning mt-2">
                      ⚠️ Este valor não inclui os custos fixos do negócio. Ele considera apenas custos diretos da venda (ingredientes, embalagens e taxas).
                    </p>
                  )}
                </div>
                {calculos.atual.lucroLiquido < 0 && (
                  <Alert className="bg-destructive/10 border-destructive/30">
                    <AlertTriangle className="h-4 w-4 text-destructive" />
                    <AlertDescription className="text-destructive text-sm">
                      Este produto está dando prejuízo!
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
                    <span>💰 {incluirCustoFixo ? 'Lucro líquido por unidade' : 'Sobra no seu bolso (antes dos custos fixos)'}</span>
                    <span className={calculos.simulado.lucroLiquido >= 0 ? 'text-success' : 'text-destructive'}>
                      {formatarMoeda(calculos.simulado.lucroLiquido)} ({formatarPorcentagem(calculos.simulado.margemLiquida)})
                    </span>
                  </div>
                  {!incluirCustoFixo && (
                    <p className="text-xs text-warning mt-2">
                      ⚠️ Este valor não inclui os custos fixos do negócio. Ele considera apenas custos diretos da venda (ingredientes, embalagens e taxas).
                    </p>
                  )}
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
