import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Search } from 'lucide-react';
import {
  CATEGORIAS_CONHECIMENTO,
  filtrarCategoriasConhecimento,
  segmentarDestaqueBusca,
  SUGESTOES_BUSCA_CONHECIMENTO,
} from '@/lib/conta/centralConhecimento';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';

const DESTAQUE_DEBOUNCE_MS = 400;

type ModalCentralConhecimentoProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

function TextoComDestaque({ texto, busca }: { texto: string; busca: string }): ReactNode {
  const segmentos = segmentarDestaqueBusca(texto, busca);
  if (segmentos.length === 1 && !segmentos[0].destaque) {
    return texto;
  }
  return (
    <>
      {segmentos.map((seg, i) =>
        seg.destaque ? (
          <mark
            key={`${seg.texto}-${i}`}
            className="m-0 rounded-[2px] border-0 bg-amber-100/60 px-0 py-px font-normal text-inherit leading-[inherit]"
          >
            {seg.texto}
          </mark>
        ) : (
          <span key={`${seg.texto}-${i}`}>{seg.texto}</span>
        ),
      )}
    </>
  );
}

/**
 * Central de Conhecimento — respostas rápidas por categoria, com busca em tempo real.
 * Filtra imediatamente; destaque apenas após digitação estabilizar (debounce).
 */
export function ModalCentralConhecimento({ open, onOpenChange }: ModalCentralConhecimentoProps) {
  const [busca, setBusca] = useState('');
  /** Termo estabilizado para destaque — vazio enquanto o usuário digita. */
  const [buscaDestaque, setBuscaDestaque] = useState('');
  const [artigoAberto, setArtigoAberto] = useState<string | undefined>();

  const termoFiltro = busca.trim();
  const categorias = useMemo(
    () => filtrarCategoriasConhecimento(CATEGORIAS_CONHECIMENTO, busca),
    [busca],
  );
  const totalResultados = useMemo(
    () => categorias.reduce((acc, cat) => acc + cat.artigos.length, 0),
    [categorias],
  );

  useEffect(() => {
    if (!open) {
      setBuscaDestaque('');
      return;
    }
    // Limpa destaque imediatamente ao digitar / limpar; reaplica após pausa.
    setBuscaDestaque('');
    const termo = busca.trim();
    if (!termo) return;

    const timer = window.setTimeout(() => {
      setBuscaDestaque(termo);
    }, DESTAQUE_DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
  }, [busca, open]);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) {
          setBusca('');
          setBuscaDestaque('');
          setArtigoAberto(undefined);
        }
      }}
    >
      <DialogContent className="sm:max-w-lg w-[calc(100vw-2rem)] max-h-[85vh] !flex flex-col gap-0 p-0 overflow-hidden">
        <div className="shrink-0 px-6 pt-6 pb-3 border-b border-border/60 space-y-3 bg-background">
          <DialogHeader className="space-y-1.5 text-left">
            <DialogTitle>Dúvidas Frequentes</DialogTitle>
            <DialogDescription>
              Respostas rápidas sobre o CustoCerto. Novos artigos serão adicionados conforme suas
              dúvidas mais comuns.
            </DialogDescription>
          </DialogHeader>

          <div className="relative">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              value={busca}
              onChange={(e) => {
                setBusca(e.target.value);
                setArtigoAberto(undefined);
              }}
              placeholder="Pesquisar..."
              className="pl-9"
              aria-label="Pesquisar nas dúvidas frequentes"
            />
          </div>

          {termoFiltro ? (
            <p className="text-[11px] text-muted-foreground/80" aria-live="polite">
              {totalResultados === 1
                ? `1 resultado para “${termoFiltro}”`
                : `${totalResultados} resultados para “${termoFiltro}”`}
            </p>
          ) : null}
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-6 py-4">
          {categorias.length === 0 && termoFiltro ? (
            <div className="py-6 px-1 text-center space-y-4">
              <div className="space-y-1">
                <p className="text-sm font-medium text-foreground">Nenhuma dúvida encontrada.</p>
                <p className="text-sm text-muted-foreground">Tente pesquisar por:</p>
              </div>
              <ul className="inline-flex flex-col items-start gap-1.5 text-sm text-left mx-auto">
                {SUGESTOES_BUSCA_CONHECIMENTO.map((sugestao) => (
                  <li key={sugestao}>
                    <button
                      type="button"
                      className="text-primary hover:underline"
                      onClick={() => {
                        setBusca(sugestao);
                        setArtigoAberto(undefined);
                      }}
                    >
                      • {sugestao}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="space-y-5">
              {categorias.map((categoria) => (
                <section key={categoria.id}>
                  <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">
                    {categoria.titulo}
                  </h3>
                  <Accordion
                    type="single"
                    collapsible
                    value={
                      artigoAberto?.startsWith(`${categoria.id}:`)
                        ? artigoAberto
                        : undefined
                    }
                    onValueChange={(v) => setArtigoAberto(v || undefined)}
                    className="rounded-lg border border-border/70"
                  >
                    {categoria.artigos.map((artigo, index) => {
                      const value = `${categoria.id}:${artigo.id}`;
                      return (
                        <AccordionItem
                          key={artigo.id}
                          value={value}
                          className={
                            index === categoria.artigos.length - 1 ? 'border-b-0 px-3' : 'px-3'
                          }
                        >
                          <AccordionTrigger className="py-3 text-left text-sm font-medium hover:no-underline">
                            <TextoComDestaque texto={artigo.pergunta} busca={buscaDestaque} />
                          </AccordionTrigger>
                          <AccordionContent className="text-sm text-muted-foreground leading-relaxed pb-3">
                            <TextoComDestaque texto={artigo.resposta} busca={buscaDestaque} />
                          </AccordionContent>
                        </AccordionItem>
                      );
                    })}
                  </Accordion>
                </section>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
