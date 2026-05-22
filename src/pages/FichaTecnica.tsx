import { useState, useMemo, useEffect } from 'react';
import { Plus, Trash2, FileText, Save, Package, Search, Cookie, Sandwich, Info } from 'lucide-react';
import { useFichasTecnicas } from '@/hooks/useFichasTecnicas';
import { useFichaTecnicaDetail } from '@/hooks/useFichaTecnicaDetail';
import { useFichaTecnicaSave } from '@/hooks/useFichaTecnicaSave';
import { isFichaWriteApiMode } from '@/hooks/useFichaTecnicaSave';
import { useProductCatalog } from '@/hooks/useProductCatalog';
import { isTechnicalSheetsApiMode } from '@/hooks/useTechnicalSheets';
import { useInsumos, isEmbalagemInsumo, isInsumosApiMode } from '@/hooks/useInsumos';
import { fichaDetailParaFormulario } from '@/lib/api/fichaTecnicaMappers';
import { shouldLoadFichaDetailFromApi } from '@/lib/api/config';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { EmptyState } from '@/components/ui/EmptyState';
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

interface EmbalagemSelecionada {
  tempId: string;
  ingrediente_id: string;
}

export default function FichaTecnica() {
  const loadFichaFromApi = shouldLoadFichaDetailFromApi();
  const fichaWriteApi = isFichaWriteApiMode();
  const { obterFichaPorProduto } = useFichasTecnicas({ enabled: !loadFichaFromApi });
  const { salvarAsync, salvando } = useFichaTecnicaSave();
  const {
    produtos,
    fichas,
    fichasDataSource,
    fichasFallbackActive,
    isLoading: loadingProdutos,
    dataSource: productsDataSource,
  } = useProductCatalog('ficha-tecnica');
  const fichasApiMode = isTechnicalSheetsApiMode();
  const { insumos, isLoading: loadingInsumos, dataSource: insumosDataSource } = useInsumos();
  const navigate = useNavigate();
  
  const [produtoSelecionadoId, setProdutoSelecionadoId] = useState<string>('');
  const [itens, setItens] = useState<ItemForm[]>([]);
  const [embalagensSelecionadas, setEmbalagensSelecionadas] = useState<EmbalagemSelecionada[]>([]);
  const [alterado, setAlterado] = useState(false);
  const [dialogAberto, setDialogAberto] = useState(false);
  const [busca, setBusca] = useState('');
  const [modoSemProduto, setModoSemProduto] = useState(false);
  const [tituloTemporario, setTituloTemporario] = useState('');
  const [tempoProducaoMin, setTempoProducaoMin] = useState<number>(0);

  const produtoSelecionado = useMemo(() => 
    produtos.find(p => p.id === produtoSelecionadoId),
    [produtos, produtoSelecionadoId]
  );

  const fichaDetailQuery = useFichaTecnicaDetail(produtoSelecionadoId, !!produtoSelecionadoId);

  // Separar ingredientes e embalagens (API: tipoInsumo; Supabase legado: prefixo [EMB])
  const ingredientesPuros = useMemo(
    () => insumos.filter((i) => !isEmbalagemInsumo(i)),
    [insumos]
  );

  const embalagensDisponiveis = useMemo(
    () => insumos.filter((i) => isEmbalagemInsumo(i)),
    [insumos]
  );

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

  // Carregar ficha existente — API Java (detalhe)
  useEffect(() => {
    if (!produtoSelecionadoId || !loadFichaFromApi) return;
    if (fichaDetailQuery.isFetching) return;

    if (fichaDetailQuery.isError) {
      setItens([]);
      setEmbalagensSelecionadas([]);
    } else if (fichaDetailQuery.data) {
      const { itens: itensForm, embalagens } = fichaDetailParaFormulario(fichaDetailQuery.data);
      setItens(itensForm);
      setEmbalagensSelecionadas(embalagens);
    } else {
      setItens([]);
      setEmbalagensSelecionadas([]);
    }
    setTempoProducaoMin(Number(produtoSelecionado?.tempo_producao ?? 0));
    setAlterado(false);
    setDialogAberto(true);
  }, [
    produtoSelecionadoId,
    loadFichaFromApi,
    fichaDetailQuery.data,
    fichaDetailQuery.isFetching,
    fichaDetailQuery.isError,
    produtoSelecionado,
  ]);

  // Carregar ficha existente — Supabase (legado)
  useEffect(() => {
    if (!produtoSelecionadoId || loadFichaFromApi) return;

    const fichaExistente = obterFichaPorProduto(produtoSelecionadoId);
    if (fichaExistente?.itens_ficha_tecnica) {
      const itensIngredientes: ItemForm[] = [];
      const itensEmbalagens: EmbalagemSelecionada[] = [];
      setTempoProducaoMin(
        Number(
          (fichaExistente as { produtos?: { tempo_producao?: number } }).produtos?.tempo_producao ??
            produtoSelecionado?.tempo_producao ??
            0
        )
      );

      fichaExistente.itens_ficha_tecnica.forEach((item) => {
        const ing = insumos.find((i) => i.id === item.ingrediente_id);
        if (ing && isEmbalagemInsumo(ing)) {
          itensEmbalagens.push({
            tempId: gerarId(),
            ingrediente_id: item.ingrediente_id,
          });
        } else {
          itensIngredientes.push({
            tempId: gerarId(),
            ingrediente_id: item.ingrediente_id,
            quantidade: Number(item.quantidade),
          });
        }
      });

      setItens(itensIngredientes);
      setEmbalagensSelecionadas(itensEmbalagens);
    } else {
      setItens([]);
      setEmbalagensSelecionadas([]);
      setTempoProducaoMin(Number(produtoSelecionado?.tempo_producao ?? 0));
    }
    setAlterado(false);
    setDialogAberto(true);
  }, [produtoSelecionadoId, loadFichaFromApi, obterFichaPorProduto, insumos, produtoSelecionado]);

  // Calcular custos dos itens
  const itensComCusto = useMemo(() => {
    return itens.map(item => {
      const ingrediente = ingredientesPuros.find(i => i.id === item.ingrediente_id) || insumos.find(i => i.id === item.ingrediente_id);
      const custoTotal = ingrediente ? Number(ingrediente.custo_unitario) * item.quantidade : 0;
      return { ...item, custoTotal, ingrediente };
    });
  }, [itens, insumos, ingredientesPuros]);

  const custoTotalIngredientes = useMemo(() => 
    itensComCusto.reduce((acc, item) => acc + item.custoTotal, 0),
    [itensComCusto]
  );

  // Calcular custo total das embalagens selecionadas
  const custoEmbalagem = useMemo(() => {
    return embalagensSelecionadas.reduce((acc, emb) => {
      const ing = insumos.find(i => i.id === emb.ingrediente_id);
      return acc + (ing ? Number(ing.custo_unitario) : 0);
    }, 0);
  }, [embalagensSelecionadas, insumos]);

  const custoTotalReceita = custoTotalIngredientes + custoEmbalagem;
  const rendimento = produtoSelecionado?.rendimento || 1;
  const custoUnitario = custoTotalReceita / rendimento;

  const adicionarItem = () => {
    if (ingredientesPuros.length === 0) {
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

  const adicionarEmbalagem = () => {
    setEmbalagensSelecionadas(prev => [...prev, {
      tempId: gerarId(),
      ingrediente_id: '',
    }]);
    setAlterado(true);
  };

  const removerEmbalagem = (tempId: string) => {
    setEmbalagensSelecionadas(prev => prev.filter(e => e.tempId !== tempId));
    setAlterado(true);
  };

  const atualizarEmbalagem = (tempId: string, ingrediente_id: string) => {
    setEmbalagensSelecionadas(prev => prev.map(e => 
      e.tempId === tempId ? { ...e, ingrediente_id } : e
    ));
    setAlterado(true);
  };

  const handleSalvar = async () => {
    if (!produtoSelecionadoId || !produtoSelecionado) return;

    const itensValidos = itens.filter((item) => item.ingrediente_id && item.quantidade > 0);
    const embalagensValidas = embalagensSelecionadas.filter((e) => e.ingrediente_id);

    const todosItens = [
      ...itensValidos.map((item) => ({
        ingrediente_id: item.ingrediente_id,
        quantidade: item.quantidade,
      })),
      ...embalagensValidas.map((e) => ({
        ingrediente_id: e.ingrediente_id,
        quantidade: 1,
      })),
    ];

    if (todosItens.length === 0) return;

    const tempoMinutos = Math.max(0, Math.floor(Number(tempoProducaoMin) || 0));

    try {
      await salvarAsync({
        produto_id: produtoSelecionadoId,
        produto: produtoSelecionado,
        itens: todosItens,
        custo_embalagem: custoEmbalagem,
        tempo_producao: tempoMinutos,
      });
      setAlterado(false);
      setDialogAberto(false);
      setProdutoSelecionadoId('');
    } catch {
      // Mantém o diálogo aberto para correção (rollback visual = estado atual do form)
    }
  };

  const abrirFicha = (produtoId: string) => {
    setModoSemProduto(false);
    setProdutoSelecionadoId(produtoId);
  };

  const abrirFichaSemProduto = () => {
    setModoSemProduto(true);
    setProdutoSelecionadoId('');
    setItens([]);
    setEmbalagensSelecionadas([]);
    setAlterado(false);
    setDialogAberto(true);
  };

  const fecharDialog = () => {
    setDialogAberto(false);
    setProdutoSelecionadoId('');
    setItens([]);
    setEmbalagensSelecionadas([]);
    setAlterado(false);
    setModoSemProduto(false);
    setTituloTemporario('');
  };

  const renderFichaCard = (produto: any) => {
    const isProduzido = produto.tipo !== 'revenda';
    
    return (
      <Card 
        key={produto.id}
        className="cursor-pointer transition-all hover:shadow-md hover:border-primary/50"
        onClick={() => abrirFicha(produto.id)}
      >
        <CardContent className="pt-4 pb-3">
          <div className="flex items-center justify-between">
            <span className="font-medium truncate">{produto.nome}</span>
            <Badge 
              variant="outline" 
              className={`text-xs font-normal ${isProduzido ? 'bg-success/10 text-success border-success/30' : 'bg-primary/10 text-primary border-primary/30'}`}
            >
              {isProduzido ? 'Produzido' : 'Revenda'}
            </Badge>
          </div>
        </CardContent>
      </Card>
    );
  };

  const loadingFichaDetalhe =
    loadFichaFromApi && !!produtoSelecionadoId && fichaDetailQuery.isFetching;

  if (loadingProdutos || loadingInsumos) {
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
          descricao="Cadastre produtos do tipo produzido (unitário ou receita) para poder criar fichas técnicas. Produtos de revenda não precisam de ficha."
          acao={{
            label: 'Ir para Produtos',
            onClick: () => navigate('/produtos'),
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
          <h1 className="page-header mb-0">Fichas Técnicas</h1>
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
          {fichasApiMode && (
            <Badge variant="outline" className="w-fit border-success/40 text-success">
              Fichas: API Java
            </Badge>
          )}
          {fichasFallbackActive && (
            <Badge variant="outline" className="w-fit border-amber-500/40 text-amber-600">
              Fichas: fallback Supabase
            </Badge>
          )}
          {!fichasApiMode && fichasDataSource === 'supabase' && (
            <Badge variant="outline" className="w-fit border-muted-foreground/40 text-muted-foreground">
              Fichas: Supabase
            </Badge>
          )}
          {fichaWriteApi && (
            <Badge variant="outline" className="w-fit border-primary/40 text-primary">
              Save: API Java
            </Badge>
          )}
          {!fichaWriteApi && (
            <Badge variant="outline" className="w-fit border-muted-foreground/40 text-muted-foreground">
              Save: Supabase
            </Badge>
          )}
          {isInsumosApiMode() && (
            <Badge variant="outline" className="w-fit border-success/40 text-success">
              Insumos: API
            </Badge>
          )}
          {insumosDataSource === 'supabase' && fichaWriteApi && (
            <Badge variant="outline" className="w-fit border-amber-500/40 text-amber-600">
              Insumos: Supabase (ative VITE_USE_API_INSUMOS)
            </Badge>
          )}
        </div>
      </div>

      {/* Seletor de Produto para criar nova ficha */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <CardTitle className="text-lg">Criar ou Editar Ficha Técnica</CardTitle>
          <Button variant="outline" size="sm" onClick={abrirFichaSemProduto}>
            <Plus size={16} className="mr-2" />
            Nova ficha técnica
          </Button>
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
              <span>
                Ficha Técnica:{' '}
                {produtoSelecionado?.nome || tituloTemporario || 'Nova Ficha Técnica'}
              </span>
              <Button
                onClick={handleSalvar}
                disabled={!alterado || salvando || !produtoSelecionadoId}
                size="sm"
              >
                <Save size={16} className="mr-2" />
                {salvando ? 'Salvando...' : 'Salvar'}
              </Button>
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-6 py-4">
            {loadingFichaDetalhe && (
              <div className="space-y-3">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-32 w-full" />
                <Skeleton className="h-24 w-full" />
              </div>
            )}
            {!loadingFichaDetalhe && (
            <>
            {/* Modo sem produto: permitir nome temporário e seleção futura de produto */}
            {!produtoSelecionado && (
              <Card className="bg-muted/20">
                <CardContent className="py-4 space-y-3">
                  <p className="text-sm text-muted-foreground">
                    Você pode montar a ficha técnica antes de vincular a um produto. Para salvar
                    de forma definitiva, selecione o produto quando ele estiver cadastrado.
                  </p>
                  <div className="grid gap-3 md:grid-cols-[minmax(0,2fr)_minmax(0,2fr)]">
                    <div>
                      <p className="text-xs font-medium text-muted-foreground mb-1">
                        Nome da ficha (opcional)
                      </p>
                      <Input
                        placeholder="Ex: Base de Açaí 1L"
                        value={tituloTemporario}
                        onChange={(e) => setTituloTemporario(e.target.value)}
                        className="bg-background"
                      />
                    </div>
                    {produtosComFicha.length > 0 && (
                      <div>
                        <p className="text-xs font-medium text-muted-foreground mb-1">
                          Vincular a um produto
                        </p>
                        <Select
                          value={produtoSelecionadoId}
                          onValueChange={(id) => setProdutoSelecionadoId(id)}
                        >
                          <SelectTrigger className="bg-background">
                            <SelectValue placeholder="Selecione quando estiver pronto para salvar" />
                          </SelectTrigger>
                          <SelectContent className="bg-popover border shadow-lg">
                            {produtosComFicha.map((produto) => (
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
                    )}
                  </div>
                </CardContent>
              </Card>
            )}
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

            {/* Tempo de produção da receita */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Tempo de produção</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <p className="text-xs text-muted-foreground">
                  Quanto tempo, em média, você leva para produzir essa receita do início ao fim.
                </p>
                <div className="flex items-center gap-2 max-w-xs">
                  <Input
                    type="number"
                    min={0}
                    value={tempoProducaoMin || ''}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setTempoProducaoMin(Number.isNaN(v) ? 0 : v);
                      setAlterado(true);
                    }}
                    className="bg-background"
                    placeholder="Ex: 45"
                  />
                  <span className="text-xs text-muted-foreground whitespace-nowrap">minutos</span>
                </div>
              </CardContent>
            </Card>

            {/* Lista de Ingredientes */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-base">Ingredientes</CardTitle>
                <Button variant="outline" size="sm" onClick={adicionarItem} disabled={ingredientesPuros.length === 0}>
                  <Plus size={16} className="mr-2" />
                  Adicionar
                </Button>
              </CardHeader>
              <CardContent>
                {ingredientesPuros.length === 0 ? (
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
                              {ingredientesPuros.map((ing) => (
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

            {/* Embalagens */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-base">📦 Embalagens</CardTitle>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={adicionarEmbalagem} 
                  disabled={embalagensDisponiveis.length === 0}
                >
                  <Plus size={16} className="mr-2" />
                  Adicionar
                </Button>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-start gap-2 p-3 bg-muted/30 rounded-lg text-xs text-muted-foreground">
                  <Info size={14} className="mt-0.5 shrink-0" />
                  <span>As embalagens precisam estar previamente cadastradas na área de <strong>Ingredientes e Embalagens → aba Embalagens</strong> para aparecerem aqui.</span>
                </div>

                {embalagensDisponiveis.length === 0 ? (
                  <div className="text-center py-4 space-y-2">
                    <p className="text-sm text-muted-foreground">
                      Nenhuma embalagem cadastrada. Cadastre uma embalagem primeiro para utilizá-la na ficha técnica.
                    </p>
                    <Button variant="outline" size="sm" onClick={() => navigate('/ingredientes')}>
                      <Package size={14} className="mr-2" />
                      Cadastrar Embalagem
                    </Button>
                  </div>
                ) : embalagensSelecionadas.length === 0 ? (
                  <div className="text-center py-4 text-sm text-muted-foreground">
                    Nenhuma embalagem adicionada. Clique em "Adicionar" para selecionar.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {embalagensSelecionadas.map((emb) => {
                      const ing = insumos.find(i => i.id === emb.ingrediente_id);
                      const custoUnit = ing ? Number(ing.custo_unitario) : 0;
                      return (
                        <div key={emb.tempId} className="flex items-center gap-2 p-2 bg-muted/30 rounded-lg">
                          <div className="flex-1">
                            <Select
                              value={emb.ingrediente_id}
                              onValueChange={(valor) => atualizarEmbalagem(emb.tempId, valor)}
                            >
                              <SelectTrigger className="bg-background">
                                <SelectValue placeholder="Selecione a embalagem" />
                              </SelectTrigger>
                              <SelectContent className="bg-popover border shadow-lg z-50 max-h-60 overflow-y-auto">
                                {embalagensDisponiveis.map((e) => (
                                  <SelectItem key={e.id} value={e.id}>
                                    {e.nome} — {formatarMoeda(Number(e.custo_unitario))}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <span className="w-20 text-right font-semibold text-destructive text-sm">
                            {formatarMoeda(custoUnit)}
                          </span>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive"
                            onClick={() => removerEmbalagem(emb.tempId)}
                          >
                            <Trash2 size={16} />
                          </Button>
                        </div>
                      );
                    })}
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
                
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Embalagens ({embalagensSelecionadas.filter(e => e.ingrediente_id).length})</span>
                  <span className="font-semibold">{formatarMoeda(custoEmbalagem)}</span>
                </div>
                
                <div className="flex justify-between items-center pt-2 border-t">
                  <span className="text-muted-foreground">Total da Receita</span>
                  <span className="font-semibold">{formatarMoeda(custoTotalReceita)}</span>
                </div>

                {tempoProducaoMin > 0 && (
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-muted-foreground">Tempo de produção (estimado)</span>
                    <span className="font-medium">{tempoProducaoMin} min</span>
                  </div>
                )}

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
            </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
