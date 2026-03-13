import { useMemo, useState } from 'react';
import { Package, DollarSign, TrendingUp, AlertTriangle, TrendingDown, Percent, Info, Pencil, BarChart3 } from 'lucide-react';
import { useProdutos } from '@/hooks/useProdutos';
import { useFichasTecnicas } from '@/hooks/useFichasTecnicas';
import { useCustosFixos, useCustosVariaveis, useConfiguracoes } from '@/hooks/useCustos';
import { useFaturamento } from '@/hooks/useFaturamento';
import { useCustosVariaveisMes } from '@/hooks/useCustosVariaveisMes';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatarMoeda, formatarPorcentagem } from '@/lib/formatters';
import { useNavigate } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface ProdutoAnalisado {
  id: string;
  nome: string;
  tipo: string;
  precoVenda: number;
  custoProducao: number;
  margemLiquida: number;
  lucroLiquido: number;
  emRisco: boolean;
}

type DialogType = 'produtos' | 'risco' | null;

export default function Dashboard() {
  const navigate = useNavigate();
  const { produtos, isLoading: loadingProdutos } = useProdutos();
  const { fichas, isLoading: loadingFichas } = useFichasTecnicas();
  const { totalCustosFixos, isLoading: loadingCustos } = useCustosFixos();
  const { custosVariaveis, isLoading: loadingCustosVar } = useCustosVariaveis();
  const { vendasMensais } = useConfiguracoes();
  const { 
    faturamentos, 
    isLoading: loadingFaturamento,
    totalMes,
    diasLancados,
  } = useFaturamento();
  const { custosVariaveisMes, totalCustosVariaveisMes, porPagamento: custosVarMesPorPagamento, isLoading: loadingCustosVarMes } = useCustosVariaveisMes();
  
  const [dialogAberto, setDialogAberto] = useState<DialogType>(null);

  const custoFixoPorUnidade = vendasMensais > 0 ? totalCustosFixos / vendasMensais : 0;

  const produtosAnalisados: ProdutoAnalisado[] = useMemo(() => {
    return produtos.map(produto => {
      let custoProducao = 0;
      
      if (produto.tipo === 'revenda') {
        custoProducao = Number(produto.custo_compra || 0);
      } else {
        const ficha = produto.fichas_tecnicas?.[0];
        if (ficha) {
          const rendimento = produto.rendimento || 1;
          custoProducao = Number(ficha.custo_total) / rendimento;
        }
      }

      const precoVenda = Number(produto.preco_venda);
      
      let taxasPercentuais = 0;
      let taxasFixas = 0;
      produto.produtos_taxas?.forEach(t => {
        const taxa = t.custos_variaveis;
        if (taxa) {
          if (taxa.tipo === 'percentual') {
            taxasPercentuais += Number(taxa.valor);
          } else {
            taxasFixas += Number(taxa.valor);
          }
        }
      });

      const valorTaxas = (precoVenda * taxasPercentuais / 100) + taxasFixas;
      const lucroLiquido = precoVenda - custoProducao - valorTaxas - custoFixoPorUnidade;
      const margemLiquida = precoVenda > 0 ? (lucroLiquido / precoVenda) * 100 : 0;

      return {
        id: produto.id,
        nome: produto.nome,
        tipo: produto.tipo,
        precoVenda,
        custoProducao,
        margemLiquida,
        lucroLiquido,
        emRisco: margemLiquida < 10 || lucroLiquido < 0,
      };
    }).filter(p => p.custoProducao > 0);
  }, [produtos, fichas, custoFixoPorUnidade]);

  const resumo = useMemo(() => {
    if (produtosAnalisados.length === 0) {
      return { totalProdutos: produtos.length, analisados: 0, emRisco: 0, margemMedia: 0, custoMedio: 0, maisLucrativo: null, menosLucrativo: null };
    }

    const emRisco = produtosAnalisados.filter(p => p.emRisco).length;
    const margemMedia = produtosAnalisados.reduce((acc, p) => acc + p.margemLiquida, 0) / produtosAnalisados.length;
    const custoMedio = produtosAnalisados.reduce((acc, p) => acc + p.custoProducao, 0) / produtosAnalisados.length;
    
    const ordenadosPorLucro = [...produtosAnalisados].sort((a, b) => b.lucroLiquido - a.lucroLiquido);
    const maisLucrativo = ordenadosPorLucro[0];
    const menosLucrativo = ordenadosPorLucro[ordenadosPorLucro.length - 1];

    return {
      totalProdutos: produtos.length,
      analisados: produtosAnalisados.length,
      emRisco,
      margemMedia,
      custoMedio,
      maisLucrativo,
      menosLucrativo,
    };
  }, [produtosAnalisados, produtos.length]);

  const produtosEmRisco = useMemo(() => 
    produtosAnalisados.filter(p => p.emRisco),
    [produtosAnalisados]
  );

  // Total custos variáveis
  const totalCustosVariaveis = useMemo(() => {
    return custosVariaveis
      .filter(c => c.ativo)
      .reduce((acc, c) => acc + Number(c.valor), 0);
  }, [custosVariaveis]);

  // Custos variáveis por forma de pagamento
  const custosVarPorPagamento = useMemo(() => {
    const ativos = custosVariaveis.filter(c => c.ativo);
    return {
      credito: ativos.filter(c => (c as any).forma_pagamento === 'credito').reduce((acc, c) => acc + Number(c.valor), 0),
      debito: ativos.filter(c => (c as any).forma_pagamento === 'debito').reduce((acc, c) => acc + Number(c.valor), 0),
      pix: ativos.filter(c => (c as any).forma_pagamento === 'pix').reduce((acc, c) => acc + Number(c.valor), 0),
      dinheiro: ativos.filter(c => (c as any).forma_pagamento === 'dinheiro').reduce((acc, c) => acc + Number(c.valor), 0),
    };
  }, [custosVariaveis]);

  // Relatório mensal
  const relatorio = useMemo(() => {
    if (faturamentos.length === 0) return null;
    const faturamentoTotal = totalMes;
    const custoFixoMensal = totalCustosFixos;
    const custoVariavelMensal = totalCustosVariaveis;
    const resultado = faturamentoTotal - custoFixoMensal - custoVariavelMensal;
    const margem = faturamentoTotal > 0 ? (resultado / faturamentoTotal) * 100 : 0;
    const ticketMedio = diasLancados > 0 ? faturamentoTotal / diasLancados : 0;
    const totalCredito = faturamentos.reduce((acc, f) => acc + Number(f.credito || 0), 0);
    const totalDebito = faturamentos.reduce((acc, f) => acc + Number(f.debito || 0), 0);
    const totalPix = faturamentos.reduce((acc, f) => acc + Number(f.pix || 0), 0);
    const totalDinheiro = faturamentos.reduce((acc, f) => acc + Number(f.dinheiro || 0), 0);
    return { faturamento: faturamentoTotal, custosFixos: custoFixoMensal, custosVariaveis: custoVariavelMensal, resultado, margem, ticketMedio, diasLancados, totalCredito, totalDebito, totalPix, totalDinheiro };
  }, [faturamentos, totalMes, totalCustosFixos, totalCustosVariaveis, diasLancados]);

  const isLoading = loadingProdutos || loadingFichas || loadingCustos || loadingCustosVar || loadingFaturamento;

  if (isLoading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-28" />)}
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (produtos.length === 0) {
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
    <TooltipProvider>
      <div className="space-y-6 animate-fade-in">
        <h1 className="page-header">Dashboard</h1>

        {/* Cards de Resumo */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card 
            className="cursor-pointer transition-all hover:border-primary/50 hover:shadow-md"
            onClick={() => setDialogAberto('produtos')}
          >
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10">
                  <Package className="text-primary" size={20} />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Total de Produtos</p>
                  <p className="text-2xl font-bold">{resumo.totalProdutos}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-destructive/10">
                  <DollarSign className="text-destructive" size={20} />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Custo Médio</p>
                  <p className="text-2xl font-bold">{formatarMoeda(resumo.custoMedio)}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Card Margem Média com subtítulo */}
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-success/10">
                  <Percent className="text-success" size={20} />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-1">
                    <p className="text-sm text-muted-foreground">Margem Média</p>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Info size={14} className="text-muted-foreground cursor-help" />
                      </TooltipTrigger>
                      <TooltipContent className="max-w-xs">
                        <p>Média ponderada considerando todos os produtos + custos fixos. Não representa a margem individual de cada produto.</p>
                      </TooltipContent>
                    </Tooltip>
                  </div>
                  <p className="text-2xl font-bold">{formatarPorcentagem(resumo.margemMedia)}</p>
                  <p className="text-[10px] text-muted-foreground leading-tight">
                    Média ponderada com custos fixos
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Card Em Risco com texto educativo */}
          <Card 
            className={`cursor-pointer transition-all hover:shadow-md ${resumo.emRisco > 0 ? 'border-destructive/50 hover:border-destructive' : 'hover:border-primary/50'}`}
            onClick={() => resumo.emRisco > 0 && setDialogAberto('risco')}
          >
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-lg ${resumo.emRisco > 0 ? 'bg-destructive/20' : 'bg-muted'}`}>
                  <AlertTriangle className={resumo.emRisco > 0 ? 'text-destructive' : 'text-muted-foreground'} size={20} />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Em Risco</p>
                  <p className="text-2xl font-bold">{resumo.emRisco} produtos</p>
                  <p className="text-[10px] text-muted-foreground leading-tight">
                    Preço abaixo do custo fixo médio ou margem líquida inferior a 10%
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tooltip sobre margens */}
        <Alert className="bg-muted/30 border-muted">
          <Info className="h-4 w-4" />
          <AlertDescription className="text-xs text-muted-foreground">
            As margens exibidas consideram o custo fixo médio por unidade, calculado a partir da média mensal de vendas.
            Produtos de baixo valor podem parecer negativos isoladamente, mas o equilíbrio acontece no volume total e no mix de vendas.
          </AlertDescription>
        </Alert>

        {/* Link para ajustar média de vendas */}
        <Button
          variant="ghost"
          size="sm"
          className="text-primary"
          onClick={() => navigate('/custos')}
        >
          <Pencil size={14} className="mr-2" />
          Ajustar média de vendas
        </Button>

        {/* Destaques */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {resumo.maisLucrativo && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <TrendingUp className="text-success" size={18} />
                  Produto Mais Lucrativo
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex justify-between items-center">
                  <div>
                    <p className="font-semibold text-lg">{resumo.maisLucrativo.nome}</p>
                    <p className="text-sm text-muted-foreground">
                      Lucro: {formatarMoeda(resumo.maisLucrativo.lucroLiquido)} ({formatarPorcentagem(resumo.maisLucrativo.margemLiquida)})
                    </p>
                  </div>
                  <Badge className="bg-success">{formatarMoeda(resumo.maisLucrativo.lucroLiquido)}/un</Badge>
                </div>
              </CardContent>
            </Card>
          )}

          {resumo.menosLucrativo && resumo.maisLucrativo?.id !== resumo.menosLucrativo?.id && (
            <Card className={resumo.menosLucrativo.emRisco ? 'border-destructive/50' : ''}>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <TrendingDown className={resumo.menosLucrativo.emRisco ? 'text-destructive' : 'text-warning'} size={18} />
                  Produto com Menor Margem
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex justify-between items-center">
                  <div>
                    <p className="font-semibold text-lg">{resumo.menosLucrativo.nome}</p>
                    <p className="text-sm text-muted-foreground">
                      Lucro: {formatarMoeda(resumo.menosLucrativo.lucroLiquido)} ({formatarPorcentagem(resumo.menosLucrativo.margemLiquida)})
                    </p>
                  </div>
                  <Badge variant={resumo.menosLucrativo.emRisco ? 'destructive' : 'outline'}>
                    {formatarMoeda(resumo.menosLucrativo.lucroLiquido)}/un
                  </Badge>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Dialog: Todos os Produtos */}
        <Dialog open={dialogAberto === 'produtos'} onOpenChange={() => setDialogAberto(null)}>
          <DialogContent className="sm:max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Package size={20} />
                Visão Geral dos Produtos
              </DialogTitle>
            </DialogHeader>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-2 font-medium">Produto</th>
                    <th className="text-right py-2 font-medium">Custo</th>
                    <th className="text-right py-2 font-medium">Venda</th>
                    <th className="text-right py-2 font-medium">Lucro</th>
                    <th className="text-right py-2 font-medium">Margem</th>
                  </tr>
                </thead>
                <tbody>
                  {produtosAnalisados.sort((a, b) => b.margemLiquida - a.margemLiquida).map(produto => (
                    <tr key={produto.id} className="border-b last:border-0">
                      <td className="py-2">
                        <div className="flex items-center gap-2">
                          <span>{produto.nome}</span>
                          {produto.emRisco && <AlertTriangle className="text-destructive" size={14} />}
                        </div>
                      </td>
                      <td className="text-right py-2 text-destructive">{formatarMoeda(produto.custoProducao)}</td>
                      <td className="text-right py-2">{formatarMoeda(produto.precoVenda)}</td>
                      <td className={`text-right py-2 font-medium ${produto.lucroLiquido >= 0 ? 'text-success' : 'text-destructive'}`}>
                        {formatarMoeda(produto.lucroLiquido)}
                      </td>
                      <td className={`text-right py-2 ${produto.margemLiquida >= 20 ? 'text-success' : produto.margemLiquida >= 10 ? 'text-warning' : 'text-destructive'}`}>
                        {formatarPorcentagem(produto.margemLiquida)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end pt-4">
              <Button variant="outline" onClick={() => navigate('/produtos')}>
                Gerenciar Produtos
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Dialog: Produtos em Risco */}
        <Dialog open={dialogAberto === 'risco'} onOpenChange={() => setDialogAberto(null)}>
          <DialogContent className="sm:max-w-xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-destructive">
                <AlertTriangle size={20} />
                Produtos com Risco de Prejuízo
              </DialogTitle>
            </DialogHeader>
            <p className="text-sm text-muted-foreground mb-4">
              Estes produtos têm preço abaixo do custo fixo médio ou margem líquida inferior a 10%. Revise os preços ou reduza os custos de produção.
            </p>
            <div className="space-y-3">
              {produtosEmRisco.map(produto => (
                <div key={produto.id} className="flex items-center justify-between p-3 bg-destructive/5 rounded-lg border border-destructive/20">
                  <div>
                    <p className="font-medium">{produto.nome}</p>
                    <p className="text-sm text-muted-foreground">
                      Custo: {formatarMoeda(produto.custoProducao)} | Venda: {formatarMoeda(produto.precoVenda)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={`font-bold ${produto.lucroLiquido < 0 ? 'text-destructive' : 'text-warning'}`}>
                      {formatarMoeda(produto.lucroLiquido)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatarPorcentagem(produto.margemLiquida)} margem
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex justify-end pt-4">
              <Button variant="outline" onClick={() => navigate('/precificacao')}>
                Ajustar Preços
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Relatórios Mensais */}
        {relatorio && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <BarChart3 size={20} />
                Relatórios
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Accordion type="single" collapsible>
                <AccordionItem value={format(new Date(), 'yyyy-MM')}>
                  <AccordionTrigger className="hover:no-underline">
                    <div className="flex items-center gap-3">
                      <span className="font-medium capitalize">
                        {format(new Date(), 'MMMM yyyy', { locale: ptBR })}
                      </span>
                      <span className="text-sm text-muted-foreground">
                        {formatarMoeda(relatorio.faturamento)}
                      </span>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                      <div className="p-4 bg-success/10 rounded-lg">
                        <p className="text-xs text-muted-foreground">Faturamento Total</p>
                        <p className="text-xl font-bold text-success">{formatarMoeda(relatorio.faturamento)}</p>
                      </div>
                      <div className="p-4 bg-destructive/10 rounded-lg">
                        <p className="text-xs text-muted-foreground">Custos Fixos Totais</p>
                        <p className="text-xl font-bold text-destructive">{formatarMoeda(relatorio.custosFixos)}</p>
                      </div>
                      <div className="p-4 bg-warning/10 rounded-lg">
                        <p className="text-xs text-muted-foreground">Custos Variáveis Totais</p>
                        <p className="text-xl font-bold text-warning">{formatarMoeda(relatorio.custosVariaveis)}</p>
                      </div>
                      <div className={`p-4 rounded-lg ${relatorio.resultado >= 0 ? 'bg-success/10' : 'bg-destructive/10'}`}>
                        <p className="text-xs text-muted-foreground">{relatorio.resultado >= 0 ? 'Lucro do Período' : 'Prejuízo do Período'}</p>
                        <p className={`text-xl font-bold ${relatorio.resultado >= 0 ? 'text-success' : 'text-destructive'}`}>
                          {formatarMoeda(relatorio.resultado)}
                        </p>
                      </div>
                    </div>

                    {/* Custos Variáveis por Forma de Pagamento */}
                    <div className="border-t pt-4 mb-4">
                      <p className="text-sm font-medium mb-2">💳 Custos Variáveis por Forma de Pagamento</p>
                      <p className="text-xs text-muted-foreground mb-3">
                        Custos variáveis representam gastos diretamente ligados à produção ou operação, como mercado, embalagens e outros custos do dia a dia.
                      </p>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                        <div className="p-3 bg-muted/50 rounded-lg">
                          <p className="text-xs text-muted-foreground">Crédito</p>
                          <p className="font-semibold">{formatarMoeda(custosVarPorPagamento.credito)}</p>
                        </div>
                        <div className="p-3 bg-muted/50 rounded-lg">
                          <p className="text-xs text-muted-foreground">Débito</p>
                          <p className="font-semibold">{formatarMoeda(custosVarPorPagamento.debito)}</p>
                        </div>
                        <div className="p-3 bg-muted/50 rounded-lg">
                          <p className="text-xs text-muted-foreground">PIX</p>
                          <p className="font-semibold">{formatarMoeda(custosVarPorPagamento.pix)}</p>
                        </div>
                        <div className="p-3 bg-muted/50 rounded-lg">
                          <p className="text-xs text-muted-foreground">Dinheiro</p>
                          <p className="font-semibold">{formatarMoeda(custosVarPorPagamento.dinheiro)}</p>
                        </div>
                      </div>
                      <div className="mt-3 p-3 bg-muted/30 rounded-lg">
                        <div className="flex justify-between items-center">
                          <p className="text-xs text-muted-foreground font-medium">Total Custos Variáveis</p>
                          <p className="font-bold">{formatarMoeda(totalCustosVariaveis)}</p>
                        </div>
                      </div>
                    </div>

                    {/* Resumo vendas por forma de pagamento */}
                    {(relatorio.totalCredito > 0 || relatorio.totalDebito > 0 || relatorio.totalPix > 0 || relatorio.totalDinheiro > 0) && (
                      <div className="border-t pt-4">
                        <p className="text-sm font-medium mb-3">🧾 Faturamento por forma de pagamento</p>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                          {relatorio.totalCredito > 0 && (
                            <div className="p-3 bg-muted/50 rounded-lg">
                              <p className="text-xs text-muted-foreground">Crédito</p>
                              <p className="font-semibold">{formatarMoeda(relatorio.totalCredito)}</p>
                            </div>
                          )}
                          {relatorio.totalDebito > 0 && (
                            <div className="p-3 bg-muted/50 rounded-lg">
                              <p className="text-xs text-muted-foreground">Débito</p>
                              <p className="font-semibold">{formatarMoeda(relatorio.totalDebito)}</p>
                            </div>
                          )}
                          {relatorio.totalPix > 0 && (
                            <div className="p-3 bg-muted/50 rounded-lg">
                              <p className="text-xs text-muted-foreground">PIX</p>
                              <p className="font-semibold">{formatarMoeda(relatorio.totalPix)}</p>
                            </div>
                          )}
                          {relatorio.totalDinheiro > 0 && (
                            <div className="p-3 bg-muted/50 rounded-lg">
                              <p className="text-xs text-muted-foreground">Dinheiro</p>
                              <p className="font-semibold">{formatarMoeda(relatorio.totalDinheiro)}</p>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                    <p className="text-xs text-muted-foreground mt-4">
                      💡 Este relatório é gerado automaticamente com base nos lançamentos diários, custos fixos e custos variáveis cadastrados.
                    </p>
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </CardContent>
          </Card>
        )}
      </div>
    </TooltipProvider>
  );
}
