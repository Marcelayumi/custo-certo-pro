import type { ReactNode } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { IconeStatusImportacao } from '@/components/importacao/IconeStatusImportacao';
import type { CartaoPendenciaRevisao } from '@/lib/importacao/lote/apresentacaoRevisaoFicha';
import { cn } from '@/lib/utils';

type BlocoAcaoNecessariaFichaProps = {
  cartao: CartaoPendenciaRevisao;
  children?: ReactNode;
  className?: string;
};

/** Destaca o nome entre aspas no resumo (só apresentação). */
export function destacarNomeNoResumo(resumo: string): ReactNode {
  const match = resumo.match(/^(.*?)"([^"]+)"(.*)$/s);
  if (!match) return resumo;
  const [, antes, nome, depois] = match;
  return (
    <>
      {antes}
      <strong className="font-bold text-foreground">&quot;{nome}&quot;</strong>
      {depois}
    </>
  );
}

/**
 * Separa o impacto aprovado em continuidade + consequência para leitura rápida.
 * Não altera o texto — só a forma de exibir.
 */
export function dividirImpactoParaDestaque(
  impacto: string,
): { continuidade: string; consequencia: string } | null {
  const separadores = [', porém ', ' porém ', ', porem ', ' porem '];
  const lower = impacto.toLowerCase();
  for (const sep of separadores) {
    const at = lower.indexOf(sep.toLowerCase());
    if (at === -1) continue;
    const primeira = impacto.slice(0, at).trim().replace(/[.,;]+$/, '');
    let segunda = impacto.slice(at + sep.length).trim();
    if (!segunda) continue;
    segunda = segunda.charAt(0).toUpperCase() + segunda.slice(1);
    return {
      continuidade: `${primeira}.`,
      consequencia: segunda.endsWith('.') ? segunda : `${segunda}.`,
    };
  }
  return null;
}

function ResumoComNomeDestacado({ resumo }: { resumo: string }) {
  return (
    <p className="text-sm font-semibold text-foreground leading-snug">
      {destacarNomeNoResumo(resumo)}
    </p>
  );
}

function BlocoImpactoDestaque({ impacto }: { impacto: string }) {
  const partes = dividirImpactoParaDestaque(impacto);

  return (
    <div
      className="rounded-md border border-amber-300/80 bg-white/90 px-3 py-3 space-y-2.5 shadow-sm dark:border-amber-700/50 dark:bg-background/80"
      data-testid="bloco-impacto-destaque"
    >
      <p className="text-[11px] font-bold uppercase tracking-wide text-amber-900 dark:text-amber-200">
        Impacto
      </p>
      {partes ? (
        <ul className="space-y-2">
          <li className="flex items-start gap-2.5 text-sm leading-snug">
            <CheckCircle2
              size={18}
              className="mt-0.5 shrink-0 text-positive-surface-foreground"
              aria-hidden
            />
            <span className="font-medium text-foreground">{partes.continuidade}</span>
          </li>
          <li className="flex items-start gap-2.5 text-sm leading-snug">
            <AlertTriangle
              size={18}
              className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400"
              aria-hidden
            />
            <span className="font-medium text-foreground">{partes.consequencia}</span>
          </li>
        </ul>
      ) : (
        <p className="text-sm font-medium text-foreground leading-relaxed">{impacto}</p>
      )}
    </div>
  );
}

/**
 * Bloco visual destacado para ações obrigatórias na revisão de fichas.
 * Hierarquia: Ação necessária → o que aconteceu → impacto → onde resolver → recomendação.
 * Apenas apresentação — não altera regras de importação.
 */
export function BlocoAcaoNecessariaFicha({
  cartao,
  children,
  className,
}: BlocoAcaoNecessariaFichaProps) {
  const critico = cartao.nivel === 'bloqueio';

  return (
    <div
      className={cn(
        'rounded-lg border-2 px-4 py-4 space-y-3 shadow-sm',
        critico
          ? 'border-critical-surface-foreground/45 bg-critical-surface/20'
          : 'border-amber-400/70 bg-amber-50 dark:border-amber-500/50 dark:bg-amber-950/35',
        className,
      )}
      data-testid="bloco-acao-necessaria"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle
          size={28}
          strokeWidth={2.25}
          className={cn(
            'mt-0.5 shrink-0',
            critico
              ? 'text-critical-surface-foreground'
              : 'text-amber-600 dark:text-amber-400',
          )}
          aria-hidden
        />
        <div className="min-w-0 flex-1 space-y-3">
          <div className="space-y-1">
            <p
              className={cn(
                'text-xs font-bold uppercase tracking-wide',
                critico
                  ? 'text-critical-surface-foreground'
                  : 'text-amber-800 dark:text-amber-300',
              )}
            >
              Ação necessária
            </p>
            <ResumoComNomeDestacado resumo={cartao.resumo} />
          </div>

          {cartao.explicacao ? (
            <div className="space-y-1">
              <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                O que aconteceu
              </p>
              <p className="text-sm text-foreground leading-relaxed">{cartao.explicacao}</p>
            </div>
          ) : null}

          {cartao.impacto ? <BlocoImpactoDestaque impacto={cartao.impacto} /> : null}

          {cartao.ondeResolver && cartao.ondeResolver.length > 0 ? (
            <div className="space-y-1.5">
              <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                Onde resolver
              </p>
              <p className="text-sm text-foreground">Após concluir a importação, revise em:</p>
              <ul className="space-y-1 pl-0.5">
                {cartao.ondeResolver.map((local) => (
                  <li
                    key={local}
                    className="flex items-start gap-2 text-sm text-foreground"
                  >
                    <IconeStatusImportacao nivel="atencao" size={12} className="mt-1 shrink-0" />
                    <span>{local}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {cartao.recomendacaoPosImportacao ? (
            <div className="rounded-md border border-amber-200/80 bg-white/80 px-3 py-2.5 space-y-1 dark:border-amber-800/60 dark:bg-background/70">
              <p className="text-xs font-semibold text-foreground">
                {cartao.recomendacaoPosImportacao.titulo}
              </p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {cartao.recomendacaoPosImportacao.texto}
              </p>
            </div>
          ) : null}

          {cartao.valorEncontrado != null ? (
            <div className="text-sm space-y-1">
              <p className="text-muted-foreground">
                Valor encontrado
                {cartao.coluna ? (
                  <>
                    {' '}
                    na coluna{' '}
                    <span className="font-medium text-foreground">{cartao.coluna}</span>
                  </>
                ) : null}
                :
              </p>
              <p className="font-semibold text-foreground text-base">
                &quot;{cartao.valorEncontrado}&quot;
              </p>
              {cartao.esperado && !cartao.recomendacaoPosImportacao ? (
                <p className="text-xs text-muted-foreground">
                  Unidades aceitas: {cartao.esperado}
                </p>
              ) : null}
            </div>
          ) : null}

          {children}
        </div>
      </div>
    </div>
  );
}
