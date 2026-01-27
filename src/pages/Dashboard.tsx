import { useMemo } from 'react';
import { Package, DollarSign, TrendingUp, AlertTriangle, TrendingDown, Percent } from 'lucide-react';
import { useProdutos } from '@/hooks/useProdutos';
import { useFichasTecnicas } from '@/hooks/useFichasTecnicas';
import { useCustosFixos, useConfiguracoes } from '@/hooks/useCustos';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatarMoeda, formatarPorcentagem } from '@/lib/formatters';
import { useNavigate } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';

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

export default function Dashboard() {
  const navigate = useNavigate();
  const { produtos, isLoading: loadingProdutos } = useProdutos();
  const { fichas, isLoading: loadingFichas } = useFichasTecnicas();
  const { totalCustosFixos, isLoading: loadingCustos } = useCustosFixos();
  const { vendasMensais } = useConfiguracoes();

  const custoFixoPorUnidade = vendasMensais > 0 ? totalCustosFixos / vendasMensais : 0;

  // Análise de produtos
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
      
      // Calcular taxas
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
    }).filter(p => p.custoProducao > 0); // Só produtos com custo calculado
  }, [produtos, fichas, custoFixoPorUnidade]);

  // Resumo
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

  const isLoading = loadingProdutos || loadingFichas || loadingCustos;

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
    <div className="space-y-6 animate-fade-in">
      <h1 className="page-header">Dashboard</h1>

      {/* Cards de Resumo */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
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

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-success/10">
                <Percent className="text-success" size={20} />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Margem Média</p>
                <p className="text-2xl font-bold">{formatarPorcentagem(resumo.margemMedia)}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className={resumo.emRisco > 0 ? 'border-destructive/50' : ''}>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg ${resumo.emRisco > 0 ? 'bg-destructive/20' : 'bg-muted'}`}>
                <AlertTriangle className={resumo.emRisco > 0 ? 'text-destructive' : 'text-muted-foreground'} size={20} />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Em Risco</p>
                <p className="text-2xl font-bold">{resumo.emRisco} produtos</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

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

      {/* Lista de Produtos em Risco */}
      {resumo.emRisco > 0 && (
        <Card className="border-destructive/30">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <AlertTriangle className="text-destructive" size={20} />
              Produtos com Risco de Prejuízo
            </CardTitle>
            <CardDescription>
              Produtos com margem líquida abaixo de 10% ou com prejuízo
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {produtosAnalisados.filter(p => p.emRisco).map(produto => (
                <div key={produto.id} className="flex items-center justify-between p-3 bg-destructive/5 rounded-lg">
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
          </CardContent>
        </Card>
      )}

      {/* Lista de todos os produtos analisados */}
      {produtosAnalisados.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Visão Geral dos Produtos</CardTitle>
          </CardHeader>
          <CardContent>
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
          </CardContent>
        </Card>
      )}
    </div>
  );
}
