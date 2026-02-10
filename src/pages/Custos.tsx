import { useState, useEffect, useCallback, useMemo } from 'react';
import { Plus, Trash2, Settings, Percent, DollarSign, Home, Building2, Info, Pencil, ChevronDown, ChevronUp, CalendarIcon, X, CreditCard, Banknote, Smartphone, Wallet } from 'lucide-react';
import { useCustosFixos, useCustosVariaveis, useConfiguracoes } from '@/hooks/useCustos';
import { useConfiguracoesNegocio } from '@/hooks/useConfiguracoesNegocio';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { InputMoeda } from '@/components/ui/InputMoeda';
import { formatarMoeda } from '@/lib/formatters';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { format, isWithinInterval, startOfDay, endOfDay, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';

function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);
  useEffect(() => {
    const handler = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(handler);
  }, [value, delay]);
  return debouncedValue;
}

const SUGESTOES_PERCENTUAL: Record<string, { min: number; max: number; padrao: number }> = {
  'Água': { min: 20, max: 40, padrao: 30 },
  'Energia': { min: 30, max: 50, padrao: 40 },
  'Internet': { min: 40, max: 60, padrao: 50 },
  'Aluguel': { min: 20, max: 40, padrao: 30 },
};

export default function Custos() {
  const { custosFixos, totalCustosFixos, isLoading: loadingFixos, atualizar: atualizarFixo, adicionar: adicionarFixo, remover: removerFixo } = useCustosFixos();
  const { custosVariaveis, isLoading: loadingVariaveis, atualizar: atualizarVariavel, adicionar: adicionarVariavel, remover: removerVariavel } = useCustosVariaveis();
  const { vendasMensais, atualizar: atualizarConfig, isLoading: loadingConfig } = useConfiguracoes();
  const { trabalhaEmCasa, tipoLocal, atualizar: atualizarConfigNegocio } = useConfiguracoesNegocio();

  const [dialogFixoAberto, setDialogFixoAberto] = useState(false);
  const [dialogVariavelAberto, setDialogVariavelAberto] = useState(false);
  const [novoVariavelPagamento, setNovoVariavelPagamento] = useState<string>('dinheiro');
  const [novoVariavelValor, setNovoVariavelValor] = useState<number>(0);
  const [novoVariavelData, setNovoVariavelData] = useState<Date>(new Date());
  const [fixosAbertos, setFixosAbertos] = useState(false);
  const [variaveisAbertos, setVariaveisAbertos] = useState(false);
  const [novoFixoNome, setNovoFixoNome] = useState('');
  const [novoVariavelNome, setNovoVariavelNome] = useState('');
  const [filtroDataInicio, setFiltroDataInicio] = useState<Date | undefined>(undefined);
  const [filtroDataFim, setFiltroDataFim] = useState<Date | undefined>(undefined);
  const filtroAtivo = filtroDataInicio && filtroDataFim;
  
  const custosVariaveisFiltrados = useMemo(() => {
    if (!filtroDataInicio || !filtroDataFim) return custosVariaveis;
    return custosVariaveis.filter(c => {
      const dataCusto = (c as any).data_lancamento ? parseISO((c as any).data_lancamento) : parseISO(c.created_at);
      return isWithinInterval(dataCusto, {
        start: startOfDay(filtroDataInicio),
        end: endOfDay(filtroDataFim),
      });
    });
  }, [custosVariaveis, filtroDataInicio, filtroDataFim]);

  const resumoFiltro = useMemo(() => {
    const total = custosVariaveisFiltrados.reduce((acc, c) => acc + Number(c.valor), 0);
    const items = custosVariaveisFiltrados;
    const porPagamento = {
      credito: items.filter(c => (c as any).forma_pagamento === 'credito').reduce((acc, c) => acc + Number(c.valor), 0),
      debito: items.filter(c => (c as any).forma_pagamento === 'debito').reduce((acc, c) => acc + Number(c.valor), 0),
      pix: items.filter(c => (c as any).forma_pagamento === 'pix').reduce((acc, c) => acc + Number(c.valor), 0),
      dinheiro: items.filter(c => !((c as any).forma_pagamento) || (c as any).forma_pagamento === 'dinheiro').reduce((acc, c) => acc + Number(c.valor), 0),
    };
    return { total, porPagamento, quantidade: items.length };
  }, [custosVariaveisFiltrados]);
  
  const [vendasInput, setVendasInput] = useState(vendasMensais);
  const debouncedVendas = useDebounce(vendasInput, 800);

  const limparFiltro = () => {
    setFiltroDataInicio(undefined);
    setFiltroDataFim(undefined);
  };

  useEffect(() => {
    setVendasInput(vendasMensais);
  }, [vendasMensais]);

  useEffect(() => {
    if (debouncedVendas !== vendasMensais && debouncedVendas > 0) {
      atualizarConfig({ chave: 'vendas_mensais', valor: debouncedVendas.toString() });
    }
  }, [debouncedVendas, vendasMensais, atualizarConfig]);

  const totalCustosFixosEfetivo = custosFixos
    .filter(c => c.ativo)
    .reduce((acc, c) => {
      const valor = Number(c.valor);
      const percentual = trabalhaEmCasa && (c as any).compartilhado ? Number((c as any).percentual_negocio || 100) / 100 : 1;
      return acc + (valor * percentual);
    }, 0);

  const custoFixoPorUnidade = vendasInput > 0 ? totalCustosFixosEfetivo / vendasInput : 0;

  const handleAdicionarFixo = () => {
    if (!novoFixoNome.trim()) return;
    adicionarFixo({ nome: novoFixoNome, valor: 0 });
    setNovoFixoNome('');
    setDialogFixoAberto(false);
  };

  const handleAdicionarVariavel = () => {
    if (!novoVariavelNome.trim()) return;
    adicionarVariavel({ nome: novoVariavelNome, tipo: 'fixo', valor: novoVariavelValor, forma_pagamento: novoVariavelPagamento, data_lancamento: format(novoVariavelData, 'yyyy-MM-dd') } as any);
    setNovoVariavelNome('');
    setNovoVariavelValor(0);
    setNovoVariavelPagamento('dinheiro');
    setNovoVariavelData(new Date());
    setDialogVariavelAberto(false);
  };

  const handleAtualizarFixo = useCallback((id: string, valor: number) => {
    atualizarFixo({ id, valor });
  }, [atualizarFixo]);

  const handleAtualizarVariavel = useCallback((id: string, valor: number) => {
    atualizarVariavel({ id, valor });
  }, [atualizarVariavel]);

  if (loadingFixos || loadingVariaveis || loadingConfig) {
    return (
      <div className="space-y-6 animate-fade-in">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-96" />
          <Skeleton className="h-96" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <h1 className="page-header">Custos Fixos e Variáveis</h1>

      {/* Contexto do Negócio */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Home size={20} />
            Onde você trabalha?
          </CardTitle>
          <CardDescription>
            Isso ajuda a calcular melhor os custos compartilhados com a casa.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RadioGroup 
            value={tipoLocal} 
            onValueChange={(value) => atualizarConfigNegocio({ tipo_local: value })}
            className="flex gap-4"
          >
            <div className="flex items-center space-x-2 p-3 rounded-lg border bg-background flex-1">
              <RadioGroupItem value="casa" id="casa" />
              <Label htmlFor="casa" className="cursor-pointer flex items-center gap-2 flex-1">
                <Home size={16} />
                Em casa
              </Label>
            </div>
            <div className="flex items-center space-x-2 p-3 rounded-lg border bg-background flex-1">
              <RadioGroupItem value="comercial" id="comercial" />
              <Label htmlFor="comercial" className="cursor-pointer flex items-center gap-2 flex-1">
                <Building2 size={16} />
                Ponto comercial
              </Label>
            </div>
          </RadioGroup>
        </CardContent>
      </Card>

      {/* Custo Fixo por Unidade — Destaque Educativo */}
      <Card className="bg-primary/5 border-primary/20">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg flex items-center gap-2">
            <Settings size={20} />
            Custo Fixo por Unidade
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert className="bg-muted/30 border-muted">
            <Info className="h-4 w-4" />
            <AlertDescription className="text-xs">
              Este valor é calculado dividindo os custos fixos mensais pela média de itens vendidos no mês. É uma estimativa para simulação de cenários.
            </AlertDescription>
          </Alert>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label className="input-label">Vendas Mensais (média)</Label>
              <div className="flex gap-2">
                <Input
                  type="number"
                  value={vendasInput}
                  onChange={(e) => setVendasInput(Number(e.target.value))}
                  className="bg-background"
                  min={1}
                />
                <Button 
                  size="sm"
                  disabled={vendasInput === vendasMensais || vendasInput <= 0}
                  onClick={() => atualizarConfig({ chave: 'vendas_mensais', valor: vendasInput.toString() })}
                >
                  Salvar
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Média total de produtos vendidos por mês.
              </p>
            </div>
            <div className="p-4 bg-primary/10 rounded-lg">
              <p className="text-xs text-muted-foreground">Custo Fixo por Unidade</p>
              <p className="text-2xl font-bold text-primary">{formatarMoeda(custoFixoPorUnidade)}</p>
            </div>
            <div className="p-4 bg-muted rounded-lg">
              <p className="text-xs text-muted-foreground">Total Custos Fixos{trabalhaEmCasa ? ' (proporcional)' : ''}</p>
              <p className="text-2xl font-bold">{formatarMoeda(totalCustosFixosEfetivo)}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Custos Fixos */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-lg flex items-center gap-2">
                <DollarSign size={20} className="text-destructive" />
                Custos Fixos (Mensais)
              </CardTitle>
              <CardDescription>Valores pagos independente das vendas</CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={() => setDialogFixoAberto(true)}>
              <Plus size={16} className="mr-2" />
              Adicionar
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {trabalhaEmCasa && (
              <Alert className="bg-muted/30 mb-4">
                <Info className="h-4 w-4" />
                <AlertDescription className="text-xs">
                  Defina apenas a parte do custo usada no negócio. Esses valores são estimativas para gestão, não contabilidade.
                </AlertDescription>
              </Alert>
            )}
            {!fixosAbertos ? (
              <Button variant="outline" onClick={() => setFixosAbertos(true)} className="w-full">
                <ChevronDown size={16} className="mr-2" />
                Ver custos fixos ({custosFixos.length})
              </Button>
            ) : (
              <>
                <Button variant="ghost" size="sm" onClick={() => setFixosAbertos(false)} className="mb-2">
                  <ChevronUp size={16} className="mr-2" />
                  Fechar lista
                </Button>
                {custosFixos.map((custo) => (
                  <CustoFixoItem
                    key={custo.id}
                    custo={custo}
                    trabalhaEmCasa={trabalhaEmCasa}
                    onToggle={(checked) => atualizarFixo({ id: custo.id, ativo: checked })}
                    onUpdate={handleAtualizarFixo}
                    onRemove={() => removerFixo(custo.id)}
                    onUpdateCompartilhado={(compartilhado, percentual) => {
                      atualizarFixo({ id: custo.id, compartilhado, percentual_negocio: percentual } as any);
                    }}
                  />
                ))}
              </>
            )}
          </CardContent>
        </Card>

        {/* Custos Variáveis — Sem taxas */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-lg flex items-center gap-2">
                <Percent size={20} className="text-warning" />
                Custos Variáveis
              </CardTitle>
              <CardDescription>
                Custos variáveis são gastos que aumentam conforme a produção ou venda, como ingredientes e embalagens.
              </CardDescription>
              <p className="text-sm font-semibold text-warning mt-1">
                Total gasto: {formatarMoeda(custosVariaveis.reduce((acc, c) => acc + Number(c.valor), 0))}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => setDialogVariavelAberto(true)}>
              <Plus size={16} className="mr-2" />
              Adicionar
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            <Alert className="bg-muted/30">
              <Info className="h-4 w-4" />
              <AlertDescription className="text-xs">
                Compras de mercado impactam o custo dos produtos através das fichas técnicas, conforme o uso dos ingredientes. Taxas de venda (cartão, iFood) ficam apenas na tela de Precificação.
              </AlertDescription>
            </Alert>

            {/* Filtro por período */}
            <div className="p-3 rounded-lg border bg-muted/20 space-y-3">
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <CalendarIcon size={12} />
                Use o período para analisar quanto você realmente gastou em compras e custos variáveis.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" size="sm" className={cn("h-8 text-xs", !filtroDataInicio && "text-muted-foreground")}>
                      <CalendarIcon size={12} className="mr-1" />
                      {filtroDataInicio ? format(filtroDataInicio, "dd/MM/yyyy") : "Data inicial"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar mode="single" selected={filtroDataInicio} onSelect={setFiltroDataInicio} initialFocus className="p-3 pointer-events-auto" locale={ptBR} />
                  </PopoverContent>
                </Popover>
                <span className="text-xs text-muted-foreground">até</span>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" size="sm" className={cn("h-8 text-xs", !filtroDataFim && "text-muted-foreground")}>
                      <CalendarIcon size={12} className="mr-1" />
                      {filtroDataFim ? format(filtroDataFim, "dd/MM/yyyy") : "Data final"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar mode="single" selected={filtroDataFim} onSelect={setFiltroDataFim} initialFocus className="p-3 pointer-events-auto" locale={ptBR} />
                  </PopoverContent>
                </Popover>
                {filtroAtivo && (
                  <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={limparFiltro}>
                    <X size={12} className="mr-1" />
                    Limpar
                  </Button>
                )}
              </div>

              {/* Resumo do período filtrado */}
              {filtroAtivo && (
                <div className="space-y-2 pt-2 border-t">
                  <p className="text-xs font-medium">
                    Período: {format(filtroDataInicio!, "dd/MM/yyyy")} a {format(filtroDataFim!, "dd/MM/yyyy")} — {resumoFiltro.quantidade} lançamento(s)
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="p-2 rounded bg-muted/40 text-center">
                      <p className="text-[10px] text-muted-foreground flex items-center justify-center gap-1"><CreditCard size={10} /> Crédito</p>
                      <p className="text-sm font-semibold">{formatarMoeda(resumoFiltro.porPagamento.credito)}</p>
                    </div>
                    <div className="p-2 rounded bg-muted/40 text-center">
                      <p className="text-[10px] text-muted-foreground flex items-center justify-center gap-1"><Banknote size={10} /> Débito</p>
                      <p className="text-sm font-semibold">{formatarMoeda(resumoFiltro.porPagamento.debito)}</p>
                    </div>
                    <div className="p-2 rounded bg-muted/40 text-center">
                      <p className="text-[10px] text-muted-foreground flex items-center justify-center gap-1"><Smartphone size={10} /> PIX</p>
                      <p className="text-sm font-semibold">{formatarMoeda(resumoFiltro.porPagamento.pix)}</p>
                    </div>
                    <div className="p-2 rounded bg-muted/40 text-center">
                      <p className="text-[10px] text-muted-foreground flex items-center justify-center gap-1"><Wallet size={10} /> Dinheiro</p>
                      <p className="text-sm font-semibold">{formatarMoeda(resumoFiltro.porPagamento.dinheiro)}</p>
                    </div>
                  </div>
                  <div className="p-2 rounded bg-primary/10 text-center">
                    <p className="text-xs text-muted-foreground">Total no período</p>
                    <p className="text-lg font-bold text-primary">{formatarMoeda(resumoFiltro.total)}</p>
                  </div>
                </div>
              )}
            </div>

            {!variaveisAbertos ? (
              <Button variant="outline" onClick={() => setVariaveisAbertos(true)} className="w-full">
                <ChevronDown size={16} className="mr-2" />
                Ver custos variáveis ({custosVariaveisFiltrados.length})
              </Button>
            ) : (
              <>
                <Button variant="ghost" size="sm" onClick={() => setVariaveisAbertos(false)} className="mb-2">
                  <ChevronUp size={16} className="mr-2" />
                  Fechar lista
                </Button>
                {custosVariaveisFiltrados.map((custo) => (
                  <CustoVariavelItem
                    key={custo.id}
                    custo={custo}
                    onUpdate={handleAtualizarVariavel}
                    onUpdatePagamento={(forma) => atualizarVariavel({ id: custo.id, forma_pagamento: forma } as any)}
                    onUpdateData={(data) => atualizarVariavel({ id: custo.id, data_lancamento: data } as any)}
                    onRemove={() => removerVariavel(custo.id)}
                  />
                ))}
                {custosVariaveisFiltrados.length === 0 && filtroAtivo && (
                  <p className="text-sm text-muted-foreground text-center py-4">Nenhum custo variável encontrado neste período.</p>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Dialog Novo Custo Fixo */}
      <Dialog open={dialogFixoAberto} onOpenChange={setDialogFixoAberto}>
        <DialogContent className="sm:max-w-md bg-card">
          <DialogHeader>
            <DialogTitle>Novo Custo Fixo</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <Label className="input-label">Nome do Custo</Label>
            <Input
              placeholder="Ex: Contador, Energia, Aluguel"
              value={novoFixoNome}
              onChange={(e) => setNovoFixoNome(e.target.value)}
              className="bg-background"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogFixoAberto(false)}>Cancelar</Button>
            <Button onClick={handleAdicionarFixo} disabled={!novoFixoNome.trim()}>Adicionar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Novo Custo Variável — Apenas compras */}
      <Dialog open={dialogVariavelAberto} onOpenChange={setDialogVariavelAberto}>
        <DialogContent className="sm:max-w-md bg-card">
          <DialogHeader>
            <DialogTitle>Nova Compra / Custo Variável</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label className="input-label">Descrição da compra</Label>
              <Input
                placeholder="Ex: Compra de farinha, Embalagens descartáveis"
                value={novoVariavelNome}
                onChange={(e) => setNovoVariavelNome(e.target.value)}
                className="bg-background"
              />
            </div>
            <div>
              <Label className="input-label">Data da compra</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className={cn("w-full justify-start text-left font-normal", !novoVariavelData && "text-muted-foreground")}>
                    <CalendarIcon size={14} className="mr-2" />
                    {format(novoVariavelData, "dd/MM/yyyy")}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar mode="single" selected={novoVariavelData} onSelect={(d) => d && setNovoVariavelData(d)} initialFocus className="p-3 pointer-events-auto" locale={ptBR} />
                </PopoverContent>
              </Popover>
              <p className="text-[11px] text-muted-foreground mt-1">Informe a data em que a compra foi realizada para manter os relatórios corretos.</p>
            </div>
            <div>
              <Label className="input-label">Forma de pagamento</Label>
              <div className="grid grid-cols-2 gap-2 mt-1">
                {[
                  { value: 'credito', label: 'Crédito' },
                  { value: 'debito', label: 'Débito' },
                  { value: 'pix', label: 'PIX' },
                  { value: 'dinheiro', label: 'Dinheiro' },
                ].map(opt => (
                  <Button
                    key={opt.value}
                    type="button"
                    variant={novoVariavelPagamento === opt.value ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setNovoVariavelPagamento(opt.value)}
                  >
                    {opt.label}
                  </Button>
                ))}
              </div>
            </div>
            <div>
              <Label className="input-label">Valor</Label>
              <InputMoeda value={novoVariavelValor} onChange={setNovoVariavelValor} className="bg-background" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogVariavelAberto(false)}>Cancelar</Button>
            <Button onClick={handleAdicionarVariavel} disabled={!novoVariavelNome.trim()}>Adicionar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function CustoFixoItem({ custo, trabalhaEmCasa, onToggle, onUpdate, onRemove, onUpdateCompartilhado }: {
  custo: any;
  trabalhaEmCasa: boolean;
  onToggle: (checked: boolean) => void;
  onUpdate: (id: string, valor: number) => void;
  onRemove: () => void;
  onUpdateCompartilhado: (compartilhado: boolean, percentual: number) => void;
}) {
  const [valor, setValor] = useState(Number(custo.valor));
  const debouncedValor = useDebounce(valor, 600);
  const isCompartilhado = custo.compartilhado || false;
  const percentualNegocio = Number(custo.percentual_negocio || 100);

  const sugestao = SUGESTOES_PERCENTUAL[custo.nome];

  useEffect(() => {
    setValor(Number(custo.valor));
  }, [custo.valor]);

  useEffect(() => {
    if (debouncedValor !== Number(custo.valor)) {
      onUpdate(custo.id, debouncedValor);
    }
  }, [debouncedValor, custo.id, custo.valor, onUpdate]);

  return (
    <div className="p-3 bg-muted/30 rounded-lg space-y-2">
      <div className="flex items-center gap-3">
        <Switch checked={custo.ativo} onCheckedChange={onToggle} />
        <span className={`flex-1 text-sm ${!custo.ativo && 'text-muted-foreground line-through'}`}>
          {custo.nome}
        </span>
        <InputMoeda value={valor} onChange={setValor} className="w-32 bg-background" disabled={!custo.ativo} />
        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={onRemove}>
          <Trash2 size={16} />
        </Button>
      </div>
      
      {trabalhaEmCasa && custo.ativo && (
        <div className="pl-10 space-y-2">
          <div className="flex items-center gap-2">
            <Switch
              checked={isCompartilhado}
              onCheckedChange={(checked) => {
                const defaultPercent = sugestao?.padrao || 50;
                onUpdateCompartilhado(checked, checked ? defaultPercent : 100);
              }}
            />
            <span className="text-xs text-muted-foreground">Compartilhado com a casa</span>
          </div>
          {isCompartilhado && (
            <div className="flex items-center gap-2">
              <Input
                type="number"
                value={percentualNegocio}
                onChange={(e) => onUpdateCompartilhado(true, Number(e.target.value))}
                className="w-20 bg-background text-sm"
                min={1}
                max={100}
              />
              <span className="text-xs text-muted-foreground">% para o negócio</span>
              {sugestao && (
                <span className="text-xs text-muted-foreground">(ref: {sugestao.min}% a {sugestao.max}%)</span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const FORMAS_PAGAMENTO = [
  { value: 'credito', label: 'Crédito' },
  { value: 'debito', label: 'Débito' },
  { value: 'pix', label: 'PIX' },
  { value: 'dinheiro', label: 'Dinheiro' },
];

function CustoVariavelItem({ custo, onUpdate, onUpdatePagamento, onUpdateData, onRemove }: {
  custo: any;
  onUpdate: (id: string, valor: number) => void;
  onUpdatePagamento: (forma: string) => void;
  onUpdateData: (data: string) => void;
  onRemove: () => void;
}) {
  const [valor, setValor] = useState(Number(custo.valor));
  const [editando, setEditando] = useState(false);
  const debouncedValor = useDebounce(valor, 600);

  useEffect(() => {
    setValor(Number(custo.valor));
  }, [custo.valor]);

  useEffect(() => {
    if (debouncedValor !== Number(custo.valor)) {
      onUpdate(custo.id, debouncedValor);
    }
  }, [debouncedValor, custo.id, custo.valor, onUpdate]);

  const formaPagamento = custo.forma_pagamento || 'dinheiro';

  return (
    <div className="p-3 bg-muted/30 rounded-lg space-y-2">
      <div className="flex items-center gap-3">
        <div className="flex-1">
          <span className="text-sm">{custo.nome}</span>
          {custo.data_lancamento && (
            <span className="text-[10px] text-muted-foreground ml-2">
              {format(parseISO(custo.data_lancamento), "dd/MM/yyyy")}
            </span>
          )}
          <span className="text-[10px] text-muted-foreground ml-2">
            • {FORMAS_PAGAMENTO.find(f => f.value === formaPagamento)?.label || 'Dinheiro'}
          </span>
        </div>
        <span className="text-sm font-medium whitespace-nowrap">{formatarMoeda(Number(custo.valor))}</span>
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setEditando(!editando)}>
          {editando ? <ChevronUp size={16} /> : <Pencil size={16} />}
        </Button>
        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={onRemove}>
          <Trash2 size={16} />
        </Button>
      </div>
      {editando && (
        <div className="pl-0 space-y-3 pt-2 border-t border-border/50">
          <div>
            <span className="text-xs text-muted-foreground">Valor:</span>
            <InputMoeda value={valor} onChange={setValor} className="w-40 bg-background mt-1" />
          </div>
          <div>
            <span className="text-xs text-muted-foreground">Forma de pagamento:</span>
            <div className="flex items-center gap-2 mt-1">
              {FORMAS_PAGAMENTO.map(opt => (
                <Button
                  key={opt.value}
                  type="button"
                  variant={formaPagamento === opt.value ? 'default' : 'outline'}
                  size="sm"
                  className="h-6 text-[10px] px-2"
                  onClick={() => onUpdatePagamento(opt.value)}
                >
                  {opt.label}
                </Button>
              ))}
            </div>
          </div>
          <div>
            <span className="text-xs text-muted-foreground">Data da compra:</span>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className="ml-2 h-7 text-xs">
                  <CalendarIcon size={12} className="mr-1" />
                  {custo.data_lancamento ? format(parseISO(custo.data_lancamento), "dd/MM/yyyy") : "Selecionar"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={custo.data_lancamento ? parseISO(custo.data_lancamento) : undefined}
                  onSelect={(d) => d && onUpdateData(format(d, 'yyyy-MM-dd'))}
                  initialFocus
                  className="p-3 pointer-events-auto"
                  locale={ptBR}
                />
              </PopoverContent>
            </Popover>
          </div>
        </div>
      )}
    </div>
  );
}
