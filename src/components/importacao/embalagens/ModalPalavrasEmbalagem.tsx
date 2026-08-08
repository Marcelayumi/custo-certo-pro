import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  PALAVRAS_EMBALAGEM_SUGERIDAS,
  deduplicarPalavras,
  normalizarPalavraEmbalagem,
} from '@/lib/importacao/embalagens/preferenciaPalavrasEmbalagem';

type ModalPalavrasEmbalagemProps = {
  open: boolean;
  palavrasIniciais?: string[];
  onOpenChange: (open: boolean) => void;
  onConfirmar: (palavras: string[]) => void;
};

/**
 * Abre com todas as palavras sugeridas pré-selecionadas (primeira visita)
 * ou com as preferências salvas. "Selecionar todas" restaura a seleção completa.
 */
export function ModalPalavrasEmbalagem({
  open,
  palavrasIniciais = [],
  onOpenChange,
  onConfirmar,
}: ModalPalavrasEmbalagemProps) {
  const sugeridasNorm = useMemo(
    () => new Set(PALAVRAS_EMBALAGEM_SUGERIDAS.map((p) => normalizarPalavraEmbalagem(p))),
    [],
  );

  const [selecionadas, setSelecionadas] = useState<Set<string>>(
    () => new Set(PALAVRAS_EMBALAGEM_SUGERIDAS),
  );
  const [custom, setCustom] = useState<string[]>([]);
  const [novaPalavra, setNovaPalavra] = useState('');

  useEffect(() => {
    if (!open) return;
    const sel = new Set<string>();
    const customs: string[] = [];
    for (const p of palavrasIniciais) {
      const n = normalizarPalavraEmbalagem(p);
      const canon = PALAVRAS_EMBALAGEM_SUGERIDAS.find(
        (s) => normalizarPalavraEmbalagem(s) === n,
      );
      if (canon) sel.add(canon);
      else if (p.trim()) customs.push(p.trim());
    }
    // Primeira visita (sem preferência): todas pré-selecionadas
    if (palavrasIniciais.length === 0) {
      setSelecionadas(new Set(PALAVRAS_EMBALAGEM_SUGERIDAS));
    } else {
      setSelecionadas(sel);
    }
    setCustom(deduplicarPalavras(customs));
    setNovaPalavra('');
  }, [open, palavrasIniciais]);

  const todasSugeridasSelecionadas = PALAVRAS_EMBALAGEM_SUGERIDAS.every((p) =>
    selecionadas.has(p),
  );

  const toggle = (palavra: string) => {
    setSelecionadas((prev) => {
      const next = new Set(prev);
      if (next.has(palavra)) next.delete(palavra);
      else next.add(palavra);
      return next;
    });
  };

  const selecionarTodas = () => {
    setSelecionadas(new Set(PALAVRAS_EMBALAGEM_SUGERIDAS));
  };

  const adicionarCustom = () => {
    const limpa = novaPalavra.trim();
    if (!limpa) return;
    const n = normalizarPalavraEmbalagem(limpa);
    if (sugeridasNorm.has(n)) {
      const canon = PALAVRAS_EMBALAGEM_SUGERIDAS.find(
        (s) => normalizarPalavraEmbalagem(s) === n,
      );
      if (canon) {
        setSelecionadas((prev) => new Set(prev).add(canon));
      }
      setNovaPalavra('');
      return;
    }
    setCustom((prev) => deduplicarPalavras([...prev, limpa]));
    setNovaPalavra('');
  };

  const removerCustom = (palavra: string) => {
    setCustom((prev) =>
      prev.filter((p) => normalizarPalavraEmbalagem(p) !== normalizarPalavraEmbalagem(palavra)),
    );
  };

  const confirmar = () => {
    onConfirmar(deduplicarPalavras([...Array.from(selecionadas), ...custom]));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Como suas embalagens aparecem na planilha?</DialogTitle>
          <DialogDescription>
            Selecione as palavras que normalmente identificam embalagens na sua empresa. Essas
            informações serão utilizadas apenas para localizar possíveis embalagens durante esta
            importação.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              {selecionadas.size + custom.length} palavra
              {selecionadas.size + custom.length === 1 ? '' : 's'} selecionada
              {selecionadas.size + custom.length === 1 ? '' : 's'}
            </p>
            {!todasSugeridasSelecionadas ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8"
                onClick={selecionarTodas}
              >
                Selecionar todas
              </Button>
            ) : null}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {PALAVRAS_EMBALAGEM_SUGERIDAS.map((palavra) => {
              const id = `emb-sug-${normalizarPalavraEmbalagem(palavra)}`;
              const checked = selecionadas.has(palavra);
              return (
                <label
                  key={palavra}
                  htmlFor={id}
                  className="flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-2 text-sm hover:bg-muted/40"
                >
                  <Checkbox
                    id={id}
                    checked={checked}
                    onCheckedChange={() => toggle(palavra)}
                  />
                  <span>{palavra}</span>
                </label>
              );
            })}
          </div>

          <div className="space-y-2 rounded-lg border bg-muted/20 px-3 py-3">
            <p className="text-sm font-medium text-foreground">
              Não encontrou como está escrito na sua planilha?
            </p>
            <p className="text-xs text-muted-foreground">
              Adicione palavras gerais (ex.: Galvanotek, PET, G670, Tubete, Acetato).
            </p>
            <div className="flex gap-2">
              <Input
                value={novaPalavra}
                onChange={(e) => setNovaPalavra(e.target.value)}
                placeholder="Adicionar palavra"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    adicionarCustom();
                  }
                }}
              />
              <Button type="button" variant="outline" onClick={adicionarCustom}>
                Adicionar
              </Button>
            </div>
            {custom.length > 0 ? (
              <ul className="flex flex-wrap gap-1.5 pt-1">
                {custom.map((p) => (
                  <li key={p}>
                    <button
                      type="button"
                      className="rounded-full border bg-background px-2.5 py-0.5 text-xs hover:bg-muted"
                      onClick={() => removerCustom(p)}
                      title="Remover"
                    >
                      {p} ×
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            Voltar
          </Button>
          <Button
            type="button"
            onClick={confirmar}
            disabled={selecionadas.size === 0 && custom.length === 0}
          >
            Usar estas palavras
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
