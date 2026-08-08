import { IconeStatusImportacao } from '@/components/importacao/IconeStatusImportacao';
import { Button } from '@/components/ui/button';
import type {
  ItemResumoPosImportacao,
  ResumoAssistentePosImportacao,
} from '@/lib/importacao/assistente/montarResumoAssistentePosImportacao';
import { priorizarConquistasAssistente } from '@/lib/assistente/assistenteCatalogo';
import { cn } from '@/lib/utils';

type GruposAssistentePosImportacaoProps = {
  dados: ResumoAssistentePosImportacao;
  className?: string;
  titulo?: string;
  /**
   * @deprecated Use dados.conquistas. Mantido para compatibilidade — mesclado no grupo Conquistas.
   */
  conquistas?: string[];
  onCta?: (item: ItemResumoPosImportacao) => void;
};

function ItemComCta({
  item,
  nivel,
  onCta,
}: {
  item: ItemResumoPosImportacao;
  nivel: 'bloqueio' | 'atencao';
  onCta?: (item: ItemResumoPosImportacao) => void;
}) {
  return (
    <li className="space-y-1.5">
      <div
        className={cn(
          'flex items-start gap-2',
          nivel === 'bloqueio'
            ? 'text-critical-surface-foreground'
            : 'text-attention-surface-foreground',
        )}
      >
        <IconeStatusImportacao nivel={nivel} size={14} className="mt-0.5 shrink-0" />
        <div className="min-w-0 space-y-1">
          <p className="font-medium text-foreground">{item.texto}</p>
          <p className="text-xs text-muted-foreground leading-relaxed">{item.justificativa}</p>
          {onCta ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 mt-1"
              onClick={() => onCta(item)}
            >
              {item.ctaRotulo}
            </Button>
          ) : (
            <p className="text-xs font-medium text-foreground pt-0.5">{item.ctaRotulo}</p>
          )}
        </div>
      </div>
    </li>
  );
}

/**
 * Ordem oficial: Pendências → Recomendações → Conquistas.
 */
export function GruposAssistentePosImportacao({
  dados,
  className,
  titulo = 'Importação concluída',
  conquistas: conquistasLegacy = [],
  onCta,
}: GruposAssistentePosImportacaoProps) {
  const conquistas = priorizarConquistasAssistente([
    ...(dados.conquistas ?? []),
    ...conquistasLegacy.map((texto, i) => ({
      id: `legacy-conquista-${i}`,
      texto,
      prioridade: 50 + i,
      modulo: 'importacao' as const,
    })),
  ]);

  const temGrupos =
    dados.pendencias.length > 0 ||
    dados.recomendacoes.length > 0 ||
    conquistas.length > 0;
  if (!temGrupos) return null;

  return (
    <div className={cn('rounded-lg border px-4 py-3 text-sm space-y-3', className)}>
      <p className="font-medium text-foreground">{titulo}</p>

      {dados.pendencias.length > 0 ? (
        <div className="space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-critical-surface-foreground">
            Pendências ({dados.pendencias.length})
          </p>
          <ul className="space-y-3">
            {dados.pendencias.map((item) => (
              <ItemComCta key={item.id} item={item} nivel="bloqueio" onCta={onCta} />
            ))}
          </ul>
        </div>
      ) : null}

      {dados.recomendacoes.length > 0 ? (
        <div className="space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-attention-surface-foreground">
            Recomendações ({dados.recomendacoes.length})
          </p>
          <ul className="space-y-3">
            {dados.recomendacoes.map((item) => (
              <ItemComCta key={item.id} item={item} nivel="atencao" onCta={onCta} />
            ))}
          </ul>
        </div>
      ) : null}

      {conquistas.length > 0 ? (
        <div className="space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-positive-surface-foreground">
            Conquistas ({conquistas.length})
          </p>
          <ul className="space-y-1.5">
            {conquistas.map((item) => (
              <li
                key={item.id}
                className="flex items-start gap-2 text-positive-surface-foreground"
              >
                <IconeStatusImportacao nivel="ok" size={14} className="mt-0.5 shrink-0" />
                <span>{item.texto}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
