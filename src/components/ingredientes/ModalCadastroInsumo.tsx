import { useEffect, useMemo, useState } from 'react';
import { Save, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { InputMoeda } from '@/components/ui/InputMoeda';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { formatarCustoUnitario, getUnidadeAbreviada } from '@/lib/formatters';
import {
  formularioCompraValido,
  montarPayloadQuantidadeCompra,
  UNIDADES_COMPRA_INGREDIENTE,
  type UnidadeCompra,
} from '@/lib/insumos/compraInsumo';
import { montarInsumoInputDeCompra } from '@/lib/importacao/insumos/regraQuantidadeFichaVsCompra';
import type { InsumoInput } from '@/hooks/useInsumos';

export type ContextoReceitaModalInsumo = {
  nomeIngrediente: string;
  quantidadeUtilizada: number;
  unidadeUtilizada: string;
};

type FormCadastroInsumo = {
  nome: string;
  custo_embalagem: number;
  quantidade_embalagem: number;
  unidade_compra: UnidadeCompra;
};

function parseNumeroInput(valor: string): number {
  const numero = Number(valor);
  return Number.isFinite(numero) ? numero : 0;
}

function formatarUsoReceita(ctx: ContextoReceitaModalInsumo): string {
  const qtd = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 4 }).format(
    ctx.quantidadeUtilizada,
  );
  return `${qtd} ${ctx.unidadeUtilizada}`.trim();
}

type ModalCadastroInsumoProps = {
  aberto: boolean;
  onAbertoChange: (aberto: boolean) => void;
  /** Nome pré-preenchido (ex.: da ficha). Preço e quantidade de compra ficam vazios. */
  nomeInicial?: string;
  /** Contexto da receita — nunca copia quantidade utilizada para o cadastro de compra. */
  contextoReceita?: ContextoReceitaModalInsumo | null;
  /**
   * Tipo persistido no catálogo. Embalagens da ficha DEVEM nascer como `embalagem`,
   * senão o backend reclassifica o item da ficha para INSUMO e o modal fica sem embalagens.
   */
  categoria?: 'ingrediente' | 'embalagem';
  salvando?: boolean;
  onSalvar: (payload: InsumoInput) => Promise<void> | void;
  titulo?: string;
};

/**
 * Formulário único de cadastro de ingrediente (reutilizado na tela de Ingredientes
 * e na revisão da Central de Importação).
 */
export function ModalCadastroInsumo({
  aberto,
  onAbertoChange,
  nomeInicial = '',
  contextoReceita = null,
  categoria = 'ingrediente',
  salvando = false,
  onSalvar,
  titulo = 'Novo Ingrediente',
}: ModalCadastroInsumoProps) {
  const [form, setForm] = useState<FormCadastroInsumo>({
    nome: '',
    custo_embalagem: 0,
    quantidade_embalagem: 0,
    unidade_compra: 'g',
  });

  useEffect(() => {
    if (!aberto) return;
    setForm({
      nome: nomeInicial.trim(),
      custo_embalagem: 0,
      quantidade_embalagem: 0,
      unidade_compra: categoria === 'embalagem' ? 'unidade' : 'g',
    });
  }, [aberto, nomeInicial, categoria]);

  const payloadQuantidade = useMemo(
    () =>
      montarPayloadQuantidadeCompra({
        quantidadeEmbalagem: form.quantidade_embalagem,
        unidadeCompra: form.unidade_compra,
        categoria,
      }),
    [form.quantidade_embalagem, form.unidade_compra, categoria],
  );

  const custoUnitarioPreview =
    payloadQuantidade.quantidade_embalagem > 0
      ? form.custo_embalagem / payloadQuantidade.quantidade_embalagem
      : 0;

  const formularioValido =
    form.nome.trim().length > 0 &&
    form.custo_embalagem > 0 &&
    formularioCompraValido(form.quantidade_embalagem);

  const formularioEmBranco =
    form.custo_embalagem === 0 && !(form.quantidade_embalagem > 0);

  const salvar = async () => {
    if (!formularioValido) return;
    const payload = montarInsumoInputDeCompra({
      nome: form.nome,
      custo_embalagem: form.custo_embalagem,
      quantidadeEmbalagem: form.quantidade_embalagem,
      unidadeCompra: form.unidade_compra,
      categoria,
    });
    await onSalvar(payload);
  };

  return (
    <Dialog open={aberto} onOpenChange={onAbertoChange}>
      <DialogContent className="sm:max-w-md bg-card">
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
          <DialogDescription>
            Informe exatamente os dados da {categoria === 'embalagem' ? 'embalagem' : 'compra'}{' '}
            (preço e quantidade comprada).
          </DialogDescription>
        </DialogHeader>

        {contextoReceita ? (
          <div className="rounded-md border bg-muted/30 px-3 py-2 space-y-1 text-sm">
            <p className="text-foreground">
              Esta receita utiliza{' '}
              <span className="font-medium tabular-nums">
                {formatarUsoReceita(contextoReceita)}
              </span>{' '}
              de <span className="font-medium">{contextoReceita.nomeIngrediente}</span>.
            </p>
            <p className="text-muted-foreground text-xs leading-relaxed">
              Agora precisamos saber como você compra{' '}
              {categoria === 'embalagem' ? 'esta embalagem' : 'este ingrediente'} para calcular
              corretamente o custo.
            </p>
            <p className="text-muted-foreground text-xs leading-relaxed">
              Consulte sua planilha, nota ou comprovante de compra e informe o preço pago e a
              quantidade da embalagem comprada.
            </p>
          </div>
        ) : null}

        <div className="space-y-4 py-1">
          <div>
            <Label className="input-label">
              {categoria === 'embalagem' ? 'Nome da embalagem' : 'Nome do ingrediente'}
            </Label>
            <Input
              placeholder={
                categoria === 'embalagem' ? 'Ex.: Papel Celofane' : 'Ex.: Farinha de trigo'
              }
              value={form.nome}
              onChange={(e) => setForm({ ...form, nome: e.target.value })}
              className="bg-background"
            />
          </div>
          <div>
            <Label className="input-label">Preço da embalagem</Label>
            <InputMoeda
              value={form.custo_embalagem}
              onChange={(valor) => setForm({ ...form, custo_embalagem: valor })}
              placeholder="Ex.: R$ 28,90"
              className="bg-background"
            />
          </div>
          <div className="space-y-2">
            <Label className="input-label">Quantidade da embalagem</Label>
            <div className="flex gap-2">
              <Input
                type="number"
                placeholder="Ex.: 5"
                value={form.quantidade_embalagem || ''}
                onChange={(e) =>
                  setForm({ ...form, quantidade_embalagem: parseNumeroInput(e.target.value) })
                }
                className="bg-background flex-1"
                min={0}
                step="any"
              />
              <Select
                value={form.unidade_compra}
                onValueChange={(value: UnidadeCompra) =>
                  setForm({ ...form, unidade_compra: value })
                }
              >
                <SelectTrigger className="bg-background w-36 min-w-36 shrink-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-popover border shadow-lg">
                  {UNIDADES_COMPRA_INGREDIENTE.map((unidade) => (
                    <SelectItem key={unidade.valor} value={unidade.valor}>
                      {unidade.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {formularioEmBranco ? (
              <div className="text-[11px] leading-relaxed text-muted-foreground/60 space-y-0.5 pt-1 select-none pointer-events-none">
                <p className="font-medium text-muted-foreground/70">Exemplo</p>
                <p>Farinha de trigo</p>
                <p>Pacote 5 kg</p>
                <p>Preço: R$ 24,90</p>
              </div>
            ) : null}
          </div>
          {payloadQuantidade.quantidade_embalagem > 0 && form.custo_embalagem > 0 ? (
            <div className="rounded-lg border border-neutral-surface-foreground/20 bg-neutral-surface p-3">
              <p className="text-xs text-muted-foreground">Custo calculado</p>
              <p className="text-lg font-bold mt-0.5 tabular-nums tracking-tight text-neutral-surface-foreground">
                {formatarCustoUnitario(custoUnitarioPreview)}
                <span className="ml-1.5 text-sm font-medium text-muted-foreground">
                  por {getUnidadeAbreviada(payloadQuantidade.unidade_base)}
                </span>
              </p>
            </div>
          ) : null}
        </div>

        <DialogFooter className="gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onAbertoChange(false)}
            disabled={salvando}
          >
            <X size={16} className="mr-2" />
            Cancelar
          </Button>
          <Button
            type="button"
            className="min-w-[8.5rem]"
            onClick={() => void salvar()}
            disabled={!formularioValido || salvando}
          >
            <Save size={16} className="mr-2" />
            {salvando ? 'Salvando...' : 'Salvar ingrediente'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
