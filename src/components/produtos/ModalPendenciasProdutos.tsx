import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { IconeStatusImportacao } from '@/components/importacao/IconeStatusImportacao';
import {
  priorizarConquistasAssistente,
  separarItensAssistente,
  type ConquistaAssistenteCatalogo,
  type PendenciaAssistenteCatalogo,
  type ResumoAssistenteCatalogo,
} from '@/lib/assistente/assistenteCatalogo';
import { cn } from '@/lib/utils';

type ModalPendenciasProdutosProps = {
  aberto: boolean;
  onAbertoChange: (aberto: boolean) => void;
  resumo: ResumoAssistenteCatalogo;
  onResolver: (id: string) => void;
};

function SecaoModal({
  titulo,
  itens,
  nivel,
  onAcao,
}: {
  titulo: string;
  itens: PendenciaAssistenteCatalogo[];
  nivel: 'bloqueio' | 'atencao';
  onAcao: (id: string) => void;
}) {
  if (itens.length === 0) return null;
  return (
    <div className="space-y-0">
      <div
        className={cn(
          'px-6 py-2 border-t',
          nivel === 'bloqueio' ? 'bg-critical-surface/20' : 'bg-attention-surface/20',
        )}
      >
        <p
          className={cn(
            'text-xs font-semibold uppercase tracking-wide',
            nivel === 'bloqueio'
              ? 'text-critical-surface-foreground'
              : 'text-attention-surface-foreground',
          )}
        >
          {titulo} ({itens.length})
        </p>
      </div>
      <div className="divide-y divide-border">
        {itens.map((pendencia) => (
          <div
            key={pendencia.id}
            className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-start sm:justify-between"
          >
            <div className="min-w-0 space-y-1">
              <p className="text-sm font-medium text-foreground flex items-start gap-2">
                <IconeStatusImportacao nivel={nivel} size={14} className="mt-0.5 shrink-0" />
                {pendencia.tituloModal}
              </p>
              <p className="text-sm text-muted-foreground pl-5">{pendencia.rotuloQuantidade}</p>
              {pendencia.justificativa ? (
                <p className="text-xs leading-relaxed text-muted-foreground pl-5">
                  {pendencia.justificativa}
                </p>
              ) : null}
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="shrink-0 self-start sm:self-center"
              onClick={() => onAcao(pendencia.id)}
            >
              {pendencia.ctaRotulo}
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}

function SecaoConquistasModal({ itens }: { itens: ConquistaAssistenteCatalogo[] }) {
  if (itens.length === 0) return null;
  return (
    <div className="space-y-0">
      <div className="px-6 py-2 border-t bg-positive-surface/20">
        <p className="text-xs font-semibold uppercase tracking-wide text-positive-surface-foreground">
          Conquistas ({itens.length})
        </p>
      </div>
      <ul className="divide-y divide-border">
        {itens.map((item) => (
          <li key={item.id} className="flex items-start gap-2 px-6 py-3 text-sm">
            <IconeStatusImportacao nivel="ok" size={14} className="mt-0.5 shrink-0" />
            <span className="text-foreground">{item.texto}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ModalPendenciasProdutos({
  aberto,
  onAbertoChange,
  resumo,
  onResolver,
}: ModalPendenciasProdutosProps) {
  const handleAcao = (id: string) => {
    onAbertoChange(false);
    onResolver(id);
  };

  const { pendencias, recomendacoes } = separarItensAssistente(resumo.pendencias);
  const conquistas = priorizarConquistasAssistente(resumo.conquistas ?? []);

  return (
    <Dialog open={aberto} onOpenChange={onAbertoChange}>
      <DialogContent className="max-w-lg gap-0 overflow-hidden bg-card p-0">
        <DialogHeader className="px-6 pb-4 pt-6">
          <DialogTitle>{resumo.tituloModal ?? 'Resolver pendências'}</DialogTitle>
        </DialogHeader>

        <SecaoModal
          titulo="Pendências"
          itens={pendencias}
          nivel="bloqueio"
          onAcao={handleAcao}
        />
        <SecaoModal
          titulo="Recomendações"
          itens={recomendacoes}
          nivel="atencao"
          onAcao={handleAcao}
        />
        <SecaoConquistasModal itens={conquistas} />

        <DialogFooter className="border-t px-6 py-4">
          <Button type="button" variant="outline" onClick={() => onAbertoChange(false)}>
            Fechar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
