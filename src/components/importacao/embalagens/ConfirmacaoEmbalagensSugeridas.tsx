import { useEffect, useState } from 'react';
import { IconeStatusImportacao } from '@/components/importacao/IconeStatusImportacao';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { CandidatoEmbalagemSugerida } from '@/lib/importacao/embalagens/detectarEmbalagensSugeridas';
import { cn } from '@/lib/utils';

type ConfirmacaoEmbalagensSugeridasProps = {
  open: boolean;
  candidatos: CandidatoEmbalagemSugerida[];
  onOpenChange: (open: boolean) => void;
  onConfirmar: (nomesNormalizados: string[]) => void;
  modoRevisaoInicial?: boolean;
};

export function ConfirmacaoEmbalagensSugeridas({
  open,
  candidatos,
  onOpenChange,
  onConfirmar,
  modoRevisaoInicial = false,
}: ConfirmacaoEmbalagensSugeridasProps) {
  const [revisando, setRevisando] = useState(modoRevisaoInicial);
  const [selecionados, setSelecionados] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!open) return;
    setRevisando(modoRevisaoInicial);
    // Por padrão marca os não duvidosos; duvidosos ficam desmarcados até revisão
    setSelecionados(
      new Set(candidatos.filter((c) => !c.duvidoso).map((c) => c.nomeNormalizado)),
    );
  }, [open, candidatos, modoRevisaoInicial]);

  const toggle = (nomeNorm: string) => {
    setSelecionados((prev) => {
      const next = new Set(prev);
      if (next.has(nomeNorm)) next.delete(nomeNorm);
      else next.add(nomeNorm);
      return next;
    });
  };

  if (candidatos.length === 0) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {revisando ? 'Revisar possíveis embalagens' : 'Possíveis embalagens encontradas'}
          </DialogTitle>
          <DialogDescription>
            Encontramos {candidatos.length} possível
            {candidatos.length === 1 ? '' : 'is'} embalagem
            {candidatos.length === 1 ? '' : 'ns'} com base nas palavras que você ensinou. Nada é
            convertido sem a sua confirmação.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">
            Selecionados: {selecionados.size} de {candidatos.length}
          </p>
          <ul className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
            {candidatos.map((c) => {
              const checked = selecionados.has(c.nomeNormalizado);
              return (
                <li key={c.nomeNormalizado}>
                  <label
                    className={cn(
                      'flex cursor-pointer items-start gap-2 rounded-md border px-3 py-2 text-sm',
                      c.duvidoso
                        ? 'border-attention-surface-foreground/30 bg-attention-surface/15'
                        : 'bg-background',
                    )}
                  >
                    <Checkbox
                      checked={checked}
                      onCheckedChange={() => toggle(c.nomeNormalizado)}
                      className="mt-0.5"
                    />
                    <span className="min-w-0 flex-1 space-y-0.5">
                      <span className="flex items-center gap-1.5 font-medium text-foreground">
                        {c.duvidoso ? <IconeStatusImportacao nivel="atencao" size={13} /> : null}
                        {c.nome}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        Palavra: {c.palavraMatch}
                        {c.duvidoso && c.motivoDuvida ? ` · ${c.motivoDuvida}` : null}
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          {!revisando ? (
            <>
              <Button type="button" variant="outline" onClick={() => setRevisando(true)}>
                Revisar
              </Button>
              <Button
                type="button"
                onClick={() => onConfirmar(Array.from(selecionados))}
                disabled={selecionados.size === 0}
              >
                Confirmar
              </Button>
            </>
          ) : (
            <>
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                Agora não
              </Button>
              <Button
                type="button"
                onClick={() => onConfirmar(Array.from(selecionados))}
                disabled={selecionados.size === 0}
              >
                Confirmar seleção
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
