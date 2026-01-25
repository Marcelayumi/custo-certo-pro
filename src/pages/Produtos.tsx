import { useState } from 'react';
import { Plus, Pencil, Trash2, Package, Save, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/EmptyState';
import { InputMoeda } from '@/components/ui/InputMoeda';
import { formatarMoeda, formatarPorcentagem } from '@/lib/formatters';
import type { Produto } from '@/types';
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

interface FormProduto {
  nome: string;
  tamanho: string;
  precoVenda: number;
  taxaIfood: number;
}

const formInicial: FormProduto = {
  nome: '',
  tamanho: '',
  precoVenda: 0,
  taxaIfood: 12,
};

export default function Produtos() {
  const { dados, adicionarProduto, atualizarProduto, removerProduto } = useApp();
  const [dialogAberto, setDialogAberto] = useState(false);
  const [produtoEditando, setProdutoEditando] = useState<Produto | null>(null);
  const [produtoExcluir, setProdutoExcluir] = useState<Produto | null>(null);
  const [form, setForm] = useState<FormProduto>(formInicial);

  const abrirDialogNovo = () => {
    setProdutoEditando(null);
    setForm(formInicial);
    setDialogAberto(true);
  };

  const abrirDialogEditar = (produto: Produto) => {
    setProdutoEditando(produto);
    setForm({
      nome: produto.nome,
      tamanho: produto.tamanho,
      precoVenda: produto.precoVenda,
      taxaIfood: produto.taxaIfood,
    });
    setDialogAberto(true);
  };

  const salvar = () => {
    if (!form.nome.trim() || !form.tamanho.trim()) return;

    if (produtoEditando) {
      atualizarProduto(produtoEditando.id, form);
    } else {
      adicionarProduto(form);
    }
    setDialogAberto(false);
    setForm(formInicial);
  };

  const confirmarExclusao = () => {
    if (produtoExcluir) {
      removerProduto(produtoExcluir.id);
      setProdutoExcluir(null);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <h1 className="page-header mb-0">Produtos</h1>
        <Button onClick={abrirDialogNovo}>
          <Plus size={18} className="mr-2" />
          Novo Produto
        </Button>
      </div>

      {dados.produtos.length === 0 ? (
        <EmptyState
          icon={Package}
          titulo="Nenhum produto cadastrado"
          descricao="Cadastre os produtos que você vende para calcular custos e lucros."
          acao={{
            label: 'Adicionar Produto',
            onClick: abrirDialogNovo,
          }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {dados.produtos.map((produto) => {
            const fichaTecnica = dados.fichasTecnicas.find(f => f.produtoId === produto.id);
            const temFicha = !!fichaTecnica;
            
            return (
              <Card key={produto.id} className="animate-fade-in">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center justify-between">
                    <div className="truncate">
                      <span>{produto.nome}</span>
                      <span className="text-sm font-normal text-muted-foreground ml-2">
                        {produto.tamanho}
                      </span>
                    </div>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => abrirDialogEditar(produto)}
                      >
                        <Pencil size={16} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:text-destructive"
                        onClick={() => setProdutoExcluir(produto)}
                      >
                        <Trash2 size={16} />
                      </Button>
                    </div>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Preço de Venda</span>
                    <span className="font-semibold">{formatarMoeda(produto.precoVenda)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Taxa iFood</span>
                    <span>{formatarPorcentagem(produto.taxaIfood)}</span>
                  </div>
                  {temFicha && fichaTecnica && (
                    <div className="flex justify-between pt-2 border-t border-border">
                      <span className="text-muted-foreground">Custo Total</span>
                      <span className="font-semibold text-destructive">
                        {formatarMoeda(fichaTecnica.custoTotal)}
                      </span>
                    </div>
                  )}
                  {!temFicha && (
                    <div className="pt-2 border-t border-border">
                      <span className="text-xs text-warning">⚠️ Sem ficha técnica</span>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Dialog de Cadastro/Edição */}
      <Dialog open={dialogAberto} onOpenChange={setDialogAberto}>
        <DialogContent className="sm:max-w-md bg-card">
          <DialogHeader>
            <DialogTitle>
              {produtoEditando ? 'Editar Produto' : 'Novo Produto'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label className="input-label">Nome do Produto</Label>
              <Input
                placeholder="Ex: Açaí"
                value={form.nome}
                onChange={(e) => setForm({ ...form, nome: e.target.value })}
                className="bg-background"
              />
            </div>
            <div>
              <Label className="input-label">Tamanho</Label>
              <Input
                placeholder="Ex: 300ml, 500ml, Grande"
                value={form.tamanho}
                onChange={(e) => setForm({ ...form, tamanho: e.target.value })}
                className="bg-background"
              />
            </div>
            <div>
              <Label className="input-label">Preço de Venda</Label>
              <InputMoeda
                value={form.precoVenda}
                onChange={(valor) => setForm({ ...form, precoVenda: valor })}
                className="bg-background"
              />
            </div>
            <div>
              <Label className="input-label">Taxa iFood (%)</Label>
              <Input
                type="number"
                placeholder="Ex: 12"
                value={form.taxaIfood}
                onChange={(e) => setForm({ ...form, taxaIfood: Number(e.target.value) })}
                className="bg-background"
                min={0}
                max={100}
                step="0.1"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Deixe em 0 se não vender pelo iFood
              </p>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDialogAberto(false)}>
              <X size={16} className="mr-2" />
              Cancelar
            </Button>
            <Button onClick={salvar} disabled={!form.nome.trim() || !form.tamanho.trim()}>
              <Save size={16} className="mr-2" />
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog de Exclusão */}
      <AlertDialog open={!!produtoExcluir} onOpenChange={() => setProdutoExcluir(null)}>
        <AlertDialogContent className="bg-card">
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir produto?</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir "{produtoExcluir?.nome} - {produtoExcluir?.tamanho}"? 
              A ficha técnica associada também será excluída. Esta ação não pode ser desfeita.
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
