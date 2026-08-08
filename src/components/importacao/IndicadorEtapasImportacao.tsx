import { cn } from '@/lib/utils';
import { ETAPAS_IMPORTACAO, type EtapaImportacao } from '@/lib/importacao/tiposImportacao';
import { fraseEtapaOnboarding } from '@/components/importacao/onboarding/mensagensOnboardingImportacao';

const ORDEM_VISIVEL: EtapaImportacao[] = [
  'arquivo',
  'analise',
  'mapeamento',
  'correcoes',
  'previsualizacao',
  'resumo',
];

type IndicadorEtapasImportacaoProps = {
  etapaAtual: EtapaImportacao;
};

export function IndicadorEtapasImportacao({ etapaAtual }: IndicadorEtapasImportacaoProps) {
  const etapaExibida =
    etapaAtual === 'importando' ? 'previsualizacao' : etapaAtual;
  const indiceAtual = ORDEM_VISIVEL.indexOf(etapaExibida);

  return (
    <div className="space-y-2">
      <ol className="flex flex-wrap items-center gap-2 sm:gap-3" aria-label="Etapas da importação">
        {ORDEM_VISIVEL.map((id, idx) => {
          const meta = ETAPAS_IMPORTACAO.find((e) => e.id === id);
          const ativa = idx === indiceAtual;
          const concluida = idx < indiceAtual;
          return (
            <li key={id} className="flex items-center gap-2">
              {idx > 0 ? (
                <span className="hidden text-muted-foreground sm:inline" aria-hidden>
                  →
                </span>
              ) : null}
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium',
                  ativa && 'bg-primary text-primary-foreground',
                  concluida && !ativa && 'bg-positive-surface text-positive-surface-foreground',
                  !ativa && !concluida && 'bg-muted text-muted-foreground',
                )}
              >
                <span className="tabular-nums">{idx + 1}</span>
                <span>{meta?.rotulo ?? id}</span>
              </span>
            </li>
          );
        })}
      </ol>
      <p className="text-xs text-muted-foreground" aria-live="polite">
        {fraseEtapaOnboarding(etapaAtual)}
      </p>
    </div>
  );
}
