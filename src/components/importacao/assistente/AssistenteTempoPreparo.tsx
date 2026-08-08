import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { AssistenteImportacao } from '@/components/importacao/AssistenteImportacao';
import { AvisoEdicaoPosterior } from '@/components/importacao/assistente/AvisoEdicaoPosterior';
import { atualizarTempoProducaoPayload, type ProdutoListItem } from '@/lib/api/productMappers';
import { AVISO_EDICAO_POSTERIOR_TEMPO_PREPARO } from '@/lib/importacao/assistente/textosOrientacaoConfigPreparacao';
import { updateProduct } from '@/services/api/productService';

type OpcaoTempo = 'medio-geral' | 'medio-categoria' | 'manual';

type AssistenteTempoPreparoProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  produtos: ProdutoListItem[];
  onConcluido?: (aplicados: number) => void;
};

function semTempo(p: ProdutoListItem): boolean {
  return (p.tempo_producao ?? 0) <= 0 && p.tipo !== 'revenda';
}

export function AssistenteTempoPreparo({
  open,
  onOpenChange,
  produtos,
  onConcluido,
}: AssistenteTempoPreparoProps) {
  const candidatos = useMemo(() => produtos.filter(semTempo), [produtos]);
  const [opcao, setOpcao] = useState<OpcaoTempo>('medio-geral');
  const [tempoGeral, setTempoGeral] = useState(60);
  const [temposCategoria, setTemposCategoria] = useState({
    doce: 60,
    salgado: 90,
    preparo: 45,
    outros: 60,
  });
  const [salvando, setSalvando] = useState(false);

  const aplicar = async () => {
    if (opcao === 'manual') {
      onConcluido?.(0);
      onOpenChange(false);
      toast.message('Receitas sem tempo ficaram marcadas como pendentes. Você pode completar depois.');
      return;
    }

    const alvo = candidatos;
    if (alvo.length === 0) {
      toast.message('Todas as receitas já possuem tempo de preparo.');
      onOpenChange(false);
      return;
    }

    setSalvando(true);
    let aplicados = 0;
    try {
      for (const produto of alvo) {
        // Nunca sobrescreve tempo já existente (já filtrado por semTempo)
        let minutos = tempoGeral;
        if (opcao === 'medio-categoria') {
          if (produto.tipo === 'preparo') minutos = temposCategoria.preparo;
          else if (produto.categoria === 'doce') minutos = temposCategoria.doce;
          else if (produto.categoria === 'salgado') minutos = temposCategoria.salgado;
          else minutos = temposCategoria.outros;
        }
        if (minutos <= 0) continue;
        await updateProduct(produto.id, atualizarTempoProducaoPayload(produto, minutos));
        aplicados += 1;
      }
      toast.success(
        aplicados === 1
          ? 'Tempo médio aplicado em 1 receita sem tempo informado.'
          : `Tempo médio aplicado em ${aplicados} receitas sem tempo informado.`,
      );
      onConcluido?.(aplicados);
      onOpenChange(false);
    } catch {
      toast.error('Não foi possível aplicar o tempo. Tente novamente.');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Como deseja definir o tempo de preparo das receitas?</DialogTitle>
          <DialogDescription>
            O tempo de preparo influencia o cálculo da mão de obra e, consequentemente, o preço
            sugerido. Você poderá alterar qualquer receita individualmente a qualquer momento.
          </DialogDescription>
        </DialogHeader>

        <AssistenteImportacao
          semantico="attention"
          mensagem={[
            'O tempo de preparo influencia o cálculo da mão de obra e, consequentemente, o preço sugerido.',
            'Este será apenas um valor inicial — você pode alterar o tempo de qualquer receita depois.',
          ]}
        />

        <AvisoEdicaoPosterior className="border-t-0 pt-0">
          {AVISO_EDICAO_POSTERIOR_TEMPO_PREPARO}
        </AvisoEdicaoPosterior>

        <p className="text-xs text-muted-foreground">
          {candidatos.length === 0
            ? 'Nenhuma receita sem tempo no momento.'
            : `${candidatos.length} receita${candidatos.length === 1 ? '' : 's'} sem tempo informado.`}
        </p>

        <RadioGroup
          value={opcao}
          onValueChange={(v) => setOpcao(v as OpcaoTempo)}
          className="space-y-3"
        >
          <label className="flex cursor-pointer gap-3 rounded-md border px-3 py-3">
            <RadioGroupItem value="medio-geral" id="tempo-geral" className="mt-1" />
            <div className="space-y-2 flex-1">
              <Label htmlFor="tempo-geral" className="font-medium">
                Aplicar um tempo médio para todas as receitas
              </Label>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  min={1}
                  className="w-24"
                  value={tempoGeral}
                  disabled={opcao !== 'medio-geral'}
                  onChange={(e) => setTempoGeral(Number(e.target.value) || 0)}
                />
                <span className="text-xs text-muted-foreground">minutos</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Aplicar apenas nas fichas que vieram sem tempo informado.
              </p>
            </div>
          </label>

          <label className="flex cursor-pointer gap-3 rounded-md border px-3 py-3">
            <RadioGroupItem value="medio-categoria" id="tempo-cat" className="mt-1" />
            <div className="space-y-2 flex-1">
              <Label htmlFor="tempo-cat" className="font-medium">
                Aplicar um tempo médio por categoria
              </Label>
              {(
                [
                  ['doce', 'Doces'],
                  ['salgado', 'Salgados'],
                  ['preparo', 'Bases'],
                  ['outros', 'Outros'],
                ] as const
              ).map(([key, rotulo]) => (
                <div key={key} className="flex items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground">{rotulo}</span>
                  <div className="flex items-center gap-1.5">
                    <Input
                      type="number"
                      min={1}
                      className="w-20"
                      disabled={opcao !== 'medio-categoria'}
                      value={temposCategoria[key]}
                      onChange={(e) =>
                        setTemposCategoria((t) => ({
                          ...t,
                          [key]: Number(e.target.value) || 0,
                        }))
                      }
                    />
                    <span className="text-[11px] text-muted-foreground">min</span>
                  </div>
                </div>
              ))}
            </div>
          </label>

          <label className="flex cursor-pointer gap-3 rounded-md border px-3 py-3">
            <RadioGroupItem value="manual" id="tempo-manual" className="mt-1" />
            <div className="space-y-1 flex-1">
              <Label htmlFor="tempo-manual" className="font-medium">
                Preencher manualmente depois
              </Label>
              <p className="text-xs text-muted-foreground">
                Essas fichas permanecerão como tempo de preparo pendente.
              </p>
            </div>
          </label>
        </RadioGroup>

        <DialogFooter className="gap-2">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            Agora não
          </Button>
          <Button type="button" disabled={salvando} onClick={() => void aplicar()}>
            {salvando ? 'Aplicando…' : 'Confirmar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
