import { useState } from 'react';
import { Plus, Trash2, Save, Settings, Percent, DollarSign } from 'lucide-react';
import { useCustosFixos, useCustosVariaveis, useConfiguracoes } from '@/hooks/useCustos';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { InputMoeda } from '@/components/ui/InputMoeda';
import { formatarMoeda } from '@/lib/formatters';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { TipoCustoVariavel } from '@/types';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';

export default function Custos() {
  const { custosFixos, totalCustosFixos, isLoading: loadingFixos, atualizar: atualizarFixo, adicionar: adicionarFixo, remover: removerFixo } = useCustosFixos();
  const { custosVariaveis, isLoading: loadingVariaveis, atualizar: atualizarVariavel, adicionar: adicionarVariavel, remover: removerVariavel } = useCustosVariaveis();
  const { vendasMensais, fatorPopular, fatorMedio, fatorPremium, atualizar: atualizarConfig, isLoading: loadingConfig } = useConfiguracoes();

  const [dialogFixoAberto, setDialogFixoAberto] = useState(false);
  const [dialogVariavelAberto, setDialogVariavelAberto] = useState(false);
  const [novoFixoNome, setNovoFixoNome] = useState('');
  const [novoVariavelNome, setNovoVariavelNome] = useState('');
  const [novoVariavelTipo, setNovoVariavelTipo] = useState<TipoCustoVariavel>('percentual');
  
  const [vendasInput, setVendasInput] = useState(vendasMensais);

  const custoFixoPorUnidade = vendasMensais > 0 ? totalCustosFixos / vendasMensais : 0;

  const handleSalvarVendas = () => {
    atualizarConfig({ chave: 'vendas_mensais', valor: vendasInput.toString() });
  };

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
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <Label className="input-label">Vendas Mensais (média)</Label>
              <div className="flex gap-2">
                <Input
                  type="number"
                  value={vendasInput}
                  onChange={(e) => setVendasInput(Number(e.target.value))}
                  className="bg-background"
                  min={1}
                />
                <Button variant="outline" onClick={handleSalvarVendas}>
                  <Save size={16} />
                </Button>
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                Informe aqui a média total de produtos vendidos por mês no seu negócio. 
                Esse valor é usado apenas para distribuir os custos fixos entre todos os produtos.
              </p>
            </div>
            <div className="p-3 bg-primary/10 rounded-lg">
              <p className="text-xs text-muted-foreground">Custo Fixo por Unidade</p>
              <p className="text-lg font-bold text-primary">{formatarMoeda(custoFixoPorUnidade)}</p>
            </div>
            <div className="p-3 bg-muted rounded-lg">
              <p className="text-xs text-muted-foreground">Total Custos Fixos</p>
              <p className="text-lg font-bold">{formatarMoeda(totalCustosFixos)}</p>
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
            {custosFixos.map((custo) => (
              <div key={custo.id} className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg">
                <Switch
                  checked={custo.ativo}
                  onCheckedChange={(checked) => atualizarFixo({ id: custo.id, ativo: checked })}
                />
                <span className={`flex-1 text-sm ${!custo.ativo && 'text-muted-foreground line-through'}`}>
                  {custo.nome}
                </span>
                <InputMoeda
                  value={Number(custo.valor)}
                  onChange={(valor) => atualizarFixo({ id: custo.id, valor })}
                  className="w-32 bg-background"
                  disabled={!custo.ativo}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-destructive"
                  onClick={() => removerFixo(custo.id)}
                >
                  <Trash2 size={16} />
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Custos Variáveis */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-lg flex items-center gap-2">
                <Percent size={20} className="text-warning" />
                Custos Variáveis
              </CardTitle>
              <CardDescription>Taxas por venda (iFood, cartão, etc)</CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={() => setDialogVariavelAberto(true)}>
              <Plus size={16} className="mr-2" />
              Adicionar
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {custosVariaveis.map((custo) => (
              <div key={custo.id} className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg">
                <Switch
                  checked={custo.ativo}
                  onCheckedChange={(checked) => atualizarVariavel({ id: custo.id, ativo: checked })}
                />
                <span className={`flex-1 text-sm ${!custo.ativo && 'text-muted-foreground line-through'}`}>
                  {custo.nome}
                  <span className="text-xs text-muted-foreground ml-1">
                    ({custo.tipo === 'percentual' ? '%' : 'R$'})
                  </span>
                </span>
                <Input
                  type="number"
                  value={Number(custo.valor)}
                  onChange={(e) => atualizarVariavel({ id: custo.id, valor: Number(e.target.value) })}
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
                  onClick={() => removerVariavel(custo.id)}
                >
                  <Trash2 size={16} />
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Fatores de Mercado */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Fatores de Mercado (Markup)</CardTitle>
          <CardDescription>
            Multiplicadores usados para sugerir preços de venda baseados no custo
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label className="input-label">Popular (ex: 2.25x)</Label>
              <Input
                type="number"
                value={fatorPopular}
                onChange={(e) => atualizarConfig({ chave: 'fator_popular', valor: e.target.value })}
                className="bg-background"
                step="0.1"
                min="1"
              />
              <p className="text-xs text-muted-foreground mt-1">Custo × {fatorPopular}</p>
            </div>
            <div>
              <Label className="input-label">Médio (ex: 3.0x)</Label>
              <Input
                type="number"
                value={fatorMedio}
                onChange={(e) => atualizarConfig({ chave: 'fator_medio', valor: e.target.value })}
                className="bg-background"
                step="0.1"
                min="1"
              />
              <p className="text-xs text-muted-foreground mt-1">Custo × {fatorMedio}</p>
            </div>
            <div>
              <Label className="input-label">Premium (ex: 4.0x)</Label>
              <Input
                type="number"
                value={fatorPremium}
                onChange={(e) => atualizarConfig({ chave: 'fator_premium', valor: e.target.value })}
                className="bg-background"
                step="0.1"
                min="1"
              />
              <p className="text-xs text-muted-foreground mt-1">Custo × {fatorPremium}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Dialog Novo Custo Fixo */}
      <Dialog open={dialogFixoAberto} onOpenChange={setDialogFixoAberto}>
        <DialogContent className="sm:max-w-md bg-card">
          <DialogHeader>
            <DialogTitle>Novo Custo Fixo</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <Label className="input-label">Nome do Custo</Label>
            <Input
              placeholder="Ex: Contador"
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
                placeholder="Ex: Taxa Rappi"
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
