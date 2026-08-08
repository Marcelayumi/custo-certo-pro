import { CheckCircle2 } from 'lucide-react';
import { IconeStatusImportacao } from '@/components/importacao/IconeStatusImportacao';
import { Button } from '@/components/ui/button';
import type { ChecklistSessaoViewModel } from '@/lib/importacao/sessao/tiposSessaoImportacao';
import { cn } from '@/lib/utils';

type ChecklistSessaoImportacaoProps = {
  checklist: ChecklistSessaoViewModel;
  onResolver: (rota: string) => void;
  onFinalizar: () => void;
  className?: string;
};

/**
 * Checklist de acompanhamento da Sessão de Importação.
 * Pendentes primeiro; concluídos depois.
 */
export function ChecklistSessaoImportacao({
  checklist,
  onResolver,
  onFinalizar,
  className,
}: ChecklistSessaoImportacaoProps) {
  if (checklist.todasResolvidas) {
    return (
      <div
        className={cn(
          'space-y-3 rounded-lg border border-positive-surface-foreground/25 bg-positive-surface/15 px-4 py-4',
          className,
        )}
      >
        <div className="flex items-start gap-2">
          <CheckCircle2 className="mt-0.5 text-positive-surface-foreground" size={22} />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-foreground">
              Importação concluída com sucesso!
            </p>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Todos os itens identificados durante a importação foram revisados.
            </p>
          </div>
        </div>
        <div className="flex justify-end">
          <Button type="button" size="sm" onClick={onFinalizar}>
            Finalizar
          </Button>
        </div>
      </div>
    );
  }

  const { progresso } = checklist;
  const pendentes = checklist.grupos.filter((g) => g.status === 'pendente');
  const concluidos = checklist.grupos.filter((g) => g.status === 'concluido');

  return (
    <div className={cn('space-y-3 rounded-lg border px-4 py-4', className)}>
      <div className="space-y-1">
        <p className="text-sm font-semibold text-foreground">Checklist da importação</p>
        <p className="text-xs text-muted-foreground">{checklist.mensagemProgresso}</p>
        <p className="text-xs font-medium text-foreground">
          Ações resolvidas: {progresso.resolvidas} de {progresso.total}
        </p>
      </div>

      {pendentes.length > 0 ? (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-attention-surface-foreground">
            Ainda faltam {progresso.restantes}{' '}
            {progresso.restantes === 1 ? 'ação' : 'ações'}
          </p>
          <ul className="space-y-2.5">
            {pendentes.map((grupo) => (
              <li key={grupo.id} className="space-y-1.5">
                <div className="flex items-start gap-2">
                  <IconeStatusImportacao nivel="atencao" size={14} className="mt-0.5 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-foreground">{grupo.rotulo}</p>
                    {grupo.pendenciasRestantes > 0 ? (
                      <p className="text-xs text-attention-surface-foreground">
                        {grupo.pendenciasRestantes === 1
                          ? '1 ação restante'
                          : `${grupo.pendenciasRestantes} ações restantes`}
                      </p>
                    ) : null}
                  </div>
                </div>
                {grupo.itens.length > 0 ? (
                  <ul className="ml-5 space-y-2 border-l border-border/60 pl-3">
                    {grupo.itens.map((item) => (
                      <li key={item.id} className="space-y-1">
                        <p className="text-xs font-medium text-foreground">{item.texto}</p>
                        <p className="text-[11px] text-muted-foreground leading-relaxed">
                          {item.justificativa}
                        </p>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 text-xs"
                          onClick={() => onResolver(item.ctaRota)}
                        >
                          {item.ctaRotulo}
                        </Button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {concluidos.length > 0 ? (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-positive-surface-foreground">
            Concluído
          </p>
          <ul className="space-y-1.5">
            {concluidos.map((grupo) => (
              <li key={grupo.id} className="flex items-start gap-2">
                <IconeStatusImportacao nivel="ok" size={14} className="mt-0.5 shrink-0" />
                <p className="text-sm font-medium text-positive-surface-foreground">
                  ✓ {grupo.rotulo}
                </p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
