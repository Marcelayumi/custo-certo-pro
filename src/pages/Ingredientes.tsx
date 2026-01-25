import { useState } from 'react';
import { Plus, Pencil, Trash2, Carrot, Save, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { EmptyState } from '@/components/ui/EmptyState';
import { InputMoeda } from '@/components/ui/InputMoeda';
import { formatarMoeda, getUnidadeLabel, getUnidadeAbreviada } from '@/lib/formatters';
import type { Ingrediente, UnidadeMedida } from '@/types';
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

const unidades: UnidadeMedida[] = ['kg', 'g', 'ml', 'l', 'unidade'];

interface FormIngrediente {
  nome: string;
  unidadeMedida: UnidadeMedida;
  custoCompra: number;
  quantidadeComprada: number;
}

const formInicial: FormIngrediente = {
  nome: '',
  unidadeMedida: 'g',
  custoCompra: 0,
  quantidadeComprada: 0,
};

export default function Ingredientes() {
  const { dados, adicionarIngrediente, atualizarIngrediente, removerIngrediente } = useApp();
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
      unidadeMedida: ingrediente.unidadeMedida,
      custoCompra: ingrediente.custoCompra,
      quantidadeComprada: ingrediente.quantidadeComprada,
    });
    setDialogAberto(true);
  };

  const salvar = () => {
    if (!form.nome.trim() || form.quantidadeComprada <= 0) return;

    if (ingredienteEditando) {
      atualizarIngrediente(ingredienteEditando.id, form);
    } else {
      adicionarIngrediente(form);
    }
    setDialogAberto(false);
    setForm(formInicial);
  };

  const confirmarExclusao = () => {
    if (ingredienteExcluir) {
      removerIngrediente(ingredienteExcluir.id);
      setIngredienteExcluir(null);
    }
  };

  const custoUnitarioPreview = form.quantidadeComprada > 0 
    ? form.custoCompra / form.quantidadeComprada 
    : 0;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <h1 className="page-header mb-0">Ingredientes</h1>
        <Button onClick={abrirDialogNovo}>
          <Plus size={18} className="mr-2" />
          Novo Ingrediente
        </Button>
      </div>

      {dados.ingredientes.length === 0 ? (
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
          {dados.ingredientes.map((ingrediente) => (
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
                  <span className="text-muted-foreground">Unidade</span>
                  <span>{getUnidadeLabel(ingrediente.unidadeMedida)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Custo de Compra</span>
                  <span>{formatarMoeda(ingrediente.custoCompra)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Quantidade</span>
                  <span>{ingrediente.quantidadeComprada} {getUnidadeAbreviada(ingrediente.unidadeMedida)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-border">
                  <span className="font-medium">Custo por {getUnidadeAbreviada(ingrediente.unidadeMedida)}</span>
                  <span className="font-bold text-primary">{formatarMoeda(ingrediente.custoUnitario)}</span>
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
              <Label className="input-label">Unidade de Medida</Label>
              <Select
                value={form.unidadeMedida}
                onValueChange={(value: UnidadeMedida) => setForm({ ...form, unidadeMedida: value })}
              >
                <SelectTrigger className="bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-popover border shadow-lg">
                  {unidades.map((unidade) => (
                    <SelectItem key={unidade} value={unidade}>
                      {getUnidadeLabel(unidade)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="input-label">Custo de Compra</Label>
              <InputMoeda
                value={form.custoCompra}
                onChange={(valor) => setForm({ ...form, custoCompra: valor })}
                className="bg-background"
              />
            </div>
            <div>
              <Label className="input-label">Quantidade Comprada ({getUnidadeAbreviada(form.unidadeMedida)})</Label>
              <Input
                type="number"
                placeholder="Ex: 1000"
                value={form.quantidadeComprada || ''}
                onChange={(e) => setForm({ ...form, quantidadeComprada: Number(e.target.value) })}
                className="bg-background"
                min={0}
                step="any"
              />
            </div>
            {form.quantidadeComprada > 0 && (
              <div className="bg-primary/10 rounded-lg p-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Custo por {getUnidadeAbreviada(form.unidadeMedida)}</span>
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
            <Button onClick={salvar} disabled={!form.nome.trim() || form.quantidadeComprada <= 0}>
              <Save size={16} className="mr-2" />
              Salvar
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
              Esta ação não pode ser desfeita.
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
