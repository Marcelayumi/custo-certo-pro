import { useState, useEffect, useCallback } from 'react';
import { Plus, Trash2, Settings, Percent, DollarSign, Package, Home, Building2, Info } from 'lucide-react';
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import type { TipoCustoVariavel } from '@/types';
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
  const [novoFixoNome, setNovoFixoNome] = useState('');
  const [novoVariavelNome, setNovoVariavelNome] = useState('');
  const [novoVariavelTipo, setNovoVariavelTipo] = useState<TipoCustoVariavel>('percentual');
  
  const [vendasInput, setVendasInput] = useState(vendasMensais);
  const debouncedVendas = useDebounce(vendasInput, 800);

  useEffect(() => {
    setVendasInput(vendasMensais);
  }, [vendasMensais]);

  useEffect(() => {
    if (debouncedVendas !== vendasMensais && debouncedVendas > 0) {
      atualizarConfig({ chave: 'vendas_mensais', valor: debouncedVendas.toString() });
    }
  }, [debouncedVendas, vendasMensais, atualizarConfig]);

  // Calcular total de custos fixos considerando percentual para quem trabalha em casa
  const totalCustosFixosEfetivo = custosFixos
    .filter(c => c.ativo)
    .reduce((acc, c) => {
      const valor = Number(c.valor);
      const percentual = trabalhaEmCasa && (c as any).compartilhado ? Number((c as any).percentual_negocio || 100) / 100 : 1;
      return acc + (valor * percentual);
    }, 0);

  const custoFixoPorUnidade = vendasInput > 0 ? totalCustosFixosEfetivo / vendasInput : 0;

  const totalCustosVariaveisPercentuais = custosVariaveis
    .filter(c => c.ativo && c.tipo === 'percentual')
    .reduce((acc, c) => acc + Number(c.valor), 0);
  
  const totalCustosVariaveisFixos = custosVariaveis
    .filter(c => c.ativo && c.tipo === 'fixo')
    .reduce((acc, c) => acc + Number(c.valor), 0);

  const handleAdicionarFixo = () => {
    if (!novoFixoNome.trim()) return;
    adicionarFixo({ nome: novoFixoNome, valor: 0 });
    setNovoFixoNome('');
    setDialogFixoAberto(false);
  };

  const handleAdicionarVariavel = () => {
    if (!novoVariavelNome.trim()) return;
    adicionarVariavel({ nome: novoVariavelNome, tipo: novoVariavelTipo, valor: 0 });
    setNovoVariavelNome('');
    setNovoVariavelTipo('percentual');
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

      {/* Configuração de Vendas */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Settings size={20} />
            Configurações
          </CardTitle>
          <CardDescription>
            Configure a quantidade média de vendas para calcular o custo fixo por unidade.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label className="input-label">Vendas Mensais (média)</Label>
              <Input
                type="number"
                value={vendasInput}
                onChange={(e) => setVendasInput(Number(e.target.value))}
                onBlur={() => {
                  if (vendasInput !== vendasMensais && vendasInput > 0) {
                    atualizarConfig({ chave: 'vendas_mensais', valor: vendasInput.toString() });
                  }
                }}
                className="bg-background"
                min={1}
              />
              <p className="text-xs text-muted-foreground mt-2">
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

      {/* Cards de totais */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="bg-gradient-to-br from-warning/10 to-warning/5 border-warning/30">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-warning/20">
                <Percent className="text-warning" size={24} />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Custos Variáveis (Taxas)</p>
                <p className="text-2xl font-bold">
                  {totalCustosVariaveisPercentuais > 0 && `${totalCustosVariaveisPercentuais}%`}
                  {totalCustosVariaveisPercentuais > 0 && totalCustosVariaveisFixos > 0 && ' + '}
                  {totalCustosVariaveisFixos > 0 && formatarMoeda(totalCustosVariaveisFixos)}
                  {totalCustosVariaveisPercentuais === 0 && totalCustosVariaveisFixos === 0 && '-'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Alert className="bg-muted/30">
          <Package className="h-4 w-4" />
          <AlertDescription>
            Compras de mercado impactam o custo dos produtos através das fichas técnicas, conforme o uso dos ingredientes.
          </AlertDescription>
        </Alert>
      </div>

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
                  Como você trabalha em casa, marque os custos compartilhados e defina o percentual usado pelo negócio. São estimativas para gestão, não valores contábeis oficiais.
                </AlertDescription>
              </Alert>
            )}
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
          </CardContent>
        </Card>

        {/* Custos Variáveis */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-lg flex items-center gap-2">
                <Percent size={20} className="text-warning" />
                Custos Variáveis (Taxas)
              </CardTitle>
              <CardDescription>Taxas por venda (iFood, cartão, PIX, etc)</CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={() => setDialogVariavelAberto(true)}>
              <Plus size={16} className="mr-2" />
              Adicionar
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {custosVariaveis.map((custo) => (
              <CustoVariavelItem
                key={custo.id}
                custo={custo}
                onToggle={(checked) => atualizarVariavel({ id: custo.id, ativo: checked })}
                onUpdate={handleAtualizarVariavel}
                onRemove={() => removerVariavel(custo.id)}
              />
            ))}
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

      {/* Dialog Novo Custo Variável */}
      <Dialog open={dialogVariavelAberto} onOpenChange={setDialogVariavelAberto}>
        <DialogContent className="sm:max-w-md bg-card">
          <DialogHeader>
            <DialogTitle>Novo Custo Variável</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label className="input-label">Nome do Custo</Label>
              <Input
                placeholder="Ex: Taxa Rappi, Taxa iFood"
                value={novoVariavelNome}
                onChange={(e) => setNovoVariavelNome(e.target.value)}
                className="bg-background"
              />
            </div>
            <div>
              <Label className="input-label">Tipo</Label>
              <Select value={novoVariavelTipo} onValueChange={(v: TipoCustoVariavel) => setNovoVariavelTipo(v)}>
                <SelectTrigger className="bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-popover border shadow-lg">
                  <SelectItem value="percentual">Percentual (%)</SelectItem>
                  <SelectItem value="fixo">Valor Fixo (R$)</SelectItem>
                </SelectContent>
              </Select>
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
        <Switch
          checked={custo.ativo}
          onCheckedChange={onToggle}
        />
        <span className={`flex-1 text-sm ${!custo.ativo && 'text-muted-foreground line-through'}`}>
          {custo.nome}
        </span>
        <InputMoeda
          value={valor}
          onChange={setValor}
          className="w-32 bg-background"
          disabled={!custo.ativo}
        />
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-destructive"
          onClick={onRemove}
        >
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
            <span className="text-xs text-muted-foreground">
              Compartilhado com a casa
            </span>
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
                <span className="text-xs text-muted-foreground">
                  (ref: {sugestao.min}% a {sugestao.max}%)
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function CustoVariavelItem({ custo, onToggle, onUpdate, onRemove }: {
  custo: any;
  onToggle: (checked: boolean) => void;
  onUpdate: (id: string, valor: number) => void;
  onRemove: () => void;
}) {
  const [valor, setValor] = useState(Number(custo.valor));
  const debouncedValor = useDebounce(valor, 600);

  useEffect(() => {
    setValor(Number(custo.valor));
  }, [custo.valor]);

  useEffect(() => {
    if (debouncedValor !== Number(custo.valor)) {
      onUpdate(custo.id, debouncedValor);
    }
  }, [debouncedValor, custo.id, custo.valor, onUpdate]);

  return (
    <div className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg">
      <Switch
        checked={custo.ativo}
        onCheckedChange={onToggle}
      />
      <span className={`flex-1 text-sm ${!custo.ativo && 'text-muted-foreground line-through'}`}>
        {custo.nome}
        <span className="text-xs text-muted-foreground ml-1">
          ({custo.tipo === 'percentual' ? '%' : 'R$'})
        </span>
      </span>
      <Input
        type="number"
        value={valor}
        onChange={(e) => setValor(Number(e.target.value))}
        className="w-24 bg-background"
        disabled={!custo.ativo}
        step="0.1"
      />
      <span className="text-sm text-muted-foreground w-6">
        {custo.tipo === 'percentual' ? '%' : ''}
      </span>
      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8 text-destructive"
        onClick={onRemove}
      >
        <Trash2 size={16} />
      </Button>
    </div>
  );
}
