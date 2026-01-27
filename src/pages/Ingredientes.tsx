import { useState } from 'react';
import { Plus, Pencil, Trash2, Carrot, Save, X } from 'lucide-react';
import { useIngredientes } from '@/hooks/useIngredientes';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { EmptyState } from '@/components/ui/EmptyState';
import { InputMoeda } from '@/components/ui/InputMoeda';
import { formatarMoeda, getUnidadeLabel, getUnidadeAbreviada } from '@/lib/formatters';
import type { Ingrediente, UnidadeBase } from '@/types';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Skeleton } from '@/components/ui/skeleton';

const unidades: { valor: UnidadeBase; label: string; dica: string }[] = [
  { valor: 'g', label: 'Grama (g)', dica: 'Use kg × 1000' },
  { valor: 'ml', label: 'Mililitro (ml)', dica: 'Use L × 1000' },
  { valor: 'unidade', label: 'Unidade', dica: 'Ovos, sachês, etc' },
];

interface FormIngrediente {
  nome: string;
  unidade_base: UnidadeBase;
  custo_embalagem: number;
  quantidade_embalagem: number;
}

const formInicial: FormIngrediente = {
  nome: '',
  unidade_base: 'g',
  custo_embalagem: 0,
  quantidade_embalagem: 0,
};

export default function Ingredientes() {
  const { ingredientes, isLoading, adicionar, atualizar, remover, adicionando, atualizando } = useIngredientes();
  const [dialogAberto, setDialogAberto] = useState(false);
  const [ingredienteEditando, setIngredienteEditando] = useState<Ingrediente | null>(null);
  const [ingredienteExcluir, setIngredienteExcluir] = useState<Ingrediente | null>(null);
  const [form, setForm] = useState<FormIngrediente>(formInicial);

  const abrirDialogNovo = () => {
    setIngredienteEditando(null);
    setForm(formInicial);
    setDialogAberto(true);
  };

  const abrirDialogEditar = (ingrediente: Ingrediente) => {
    setIngredienteEditando(ingrediente);
    setForm({
      nome: ingrediente.nome,
      unidade_base: ingrediente.unidade_base,
      custo_embalagem: Number(ingrediente.custo_embalagem),
      quantidade_embalagem: Number(ingrediente.quantidade_embalagem),
    });
    setDialogAberto(true);
  };

  const salvar = () => {
    if (!form.nome.trim() || form.quantidade_embalagem <= 0) return;

    if (ingredienteEditando) {
      atualizar({ id: ingredienteEditando.id, ...form });
    } else {
      adicionar(form);
    }
    setDialogAberto(false);
    setForm(formInicial);
  };

  const confirmarExclusao = () => {
    if (ingredienteExcluir) {
      remover(ingredienteExcluir.id);
      setIngredienteExcluir(null);
    }
  };

  const custoUnitarioPreview = form.quantidade_embalagem > 0 
    ? form.custo_embalagem / form.quantidade_embalagem 
    : 0;

  if (isLoading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-10 w-40" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-48" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <h1 className="page-header mb-0">Ingredientes</h1>
        <Button onClick={abrirDialogNovo}>
          <Plus size={18} className="mr-2" />
          Novo Ingrediente
        </Button>
      </div>

      {ingredientes.length === 0 ? (
        <EmptyState
          icon={Carrot}
          titulo="Nenhum ingrediente cadastrado"
          descricao="Cadastre os ingredientes que você usa nas suas receitas para calcular os custos."
          acao={{
            label: 'Adicionar Ingrediente',
            onClick: abrirDialogNovo,
          }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {ingredientes.map((ingrediente) => (
            <Card key={ingrediente.id} className="animate-fade-in">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center justify-between">
                  <span className="truncate">{ingrediente.nome}</span>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => abrirDialogEditar(ingrediente)}
                    >
                      <Pencil size={16} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:text-destructive"
                      onClick={() => setIngredienteExcluir(ingrediente)}
                    >
                      <Trash2 size={16} />
                    </Button>
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Unidade Base</span>
                  <span>{getUnidadeLabel(ingrediente.unidade_base)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Custo da Embalagem</span>
                  <span>{formatarMoeda(Number(ingrediente.custo_embalagem))}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Quantidade</span>
                  <span>{ingrediente.quantidade_embalagem} {getUnidadeAbreviada(ingrediente.unidade_base)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-border">
                  <span className="font-medium">Custo por {getUnidadeAbreviada(ingrediente.unidade_base)}</span>
                  <span className="font-bold text-primary">{formatarMoeda(Number(ingrediente.custo_unitario))}</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Dialog de Cadastro/Edição */}
      <Dialog open={dialogAberto} onOpenChange={setDialogAberto}>
        <DialogContent className="sm:max-w-md bg-card">
          <DialogHeader>
            <DialogTitle>
              {ingredienteEditando ? 'Editar Ingrediente' : 'Novo Ingrediente'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label className="input-label">Nome do Ingrediente</Label>
              <Input
                placeholder="Ex: Farinha de trigo"
                value={form.nome}
                onChange={(e) => setForm({ ...form, nome: e.target.value })}
                className="bg-background"
              />
            </div>
            <div>
              <Label className="input-label">Unidade Base</Label>
              <Select
                value={form.unidade_base}
                onValueChange={(value: UnidadeBase) => setForm({ ...form, unidade_base: value })}
              >
                <SelectTrigger className="bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-popover border shadow-lg">
                  {unidades.map((unidade) => (
                    <SelectItem key={unidade.valor} value={unidade.valor}>
                      <div className="flex flex-col">
                        <span>{unidade.label}</span>
                        <span className="text-xs text-muted-foreground">{unidade.dica}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground mt-1">
                💡 Para kg, multiplique por 1000 (1kg = 1000g). Para litro, multiplique por 1000 (1L = 1000ml).
              </p>
            </div>
            <div>
              <Label className="input-label">Custo da Embalagem</Label>
              <InputMoeda
                value={form.custo_embalagem}
                onChange={(valor) => setForm({ ...form, custo_embalagem: valor })}
                className="bg-background"
              />
            </div>
            <div>
              <Label className="input-label">Quantidade da Embalagem ({getUnidadeAbreviada(form.unidade_base)})</Label>
              <Input
                type="number"
                placeholder="Ex: 1000 para 1kg"
                value={form.quantidade_embalagem || ''}
                onChange={(e) => setForm({ ...form, quantidade_embalagem: Number(e.target.value) })}
                className="bg-background"
                min={0}
                step="any"
              />
            </div>
            {form.quantidade_embalagem > 0 && (
              <div className="bg-primary/10 rounded-lg p-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Custo por {getUnidadeAbreviada(form.unidade_base)}</span>
                  <span className="font-bold text-primary">{formatarMoeda(custoUnitarioPreview)}</span>
                </div>
              </div>
            )}
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDialogAberto(false)}>
              <X size={16} className="mr-2" />
              Cancelar
            </Button>
            <Button onClick={salvar} disabled={!form.nome.trim() || form.quantidade_embalagem <= 0 || adicionando || atualizando}>
              <Save size={16} className="mr-2" />
              {adicionando || atualizando ? 'Salvando...' : 'Salvar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog de Exclusão */}
      <AlertDialog open={!!ingredienteExcluir} onOpenChange={() => setIngredienteExcluir(null)}>
        <AlertDialogContent className="bg-card">
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir ingrediente?</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir "{ingredienteExcluir?.nome}"? 
              Esta ação não pode ser desfeita. Se este ingrediente está sendo usado em alguma ficha técnica, a exclusão será bloqueada.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmarExclusao} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
