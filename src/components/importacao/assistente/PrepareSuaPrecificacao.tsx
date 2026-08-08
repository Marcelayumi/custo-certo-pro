import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { IconeStatusImportacao } from '@/components/importacao/IconeStatusImportacao';
import { Button } from '@/components/ui/button';
import { montarConducaoPreparacaoPrecificacao } from '@/lib/importacao/assistente/montarConducaoPreparacaoPrecificacao';
import type {
  IdConfigPreparacaoPrecificacao,
  ProgressoPreparacaoPrecificacao,
} from '@/lib/importacao/assistente/montarProgressoPreparacaoPrecificacao';
import { cn } from '@/lib/utils';

const ACAO_ROTULO: Record<IdConfigPreparacaoPrecificacao, string> = {
  'mao-obra': 'Configurar mão de obra',
  'custos-fixos': 'Configurar custos fixos',
  'pro-labore': 'Configurar pró-labore',
  'tempo-preparo': 'Definir tempo de preparo',
};

type PrepareSuaPrecificacaoProps = {
  progresso: ProgressoPreparacaoPrecificacao;
  /** Etapas que o usuário optou por fazer depois (sessão). */
  adiados?: readonly IdConfigPreparacaoPrecificacao[];
  /** true = acabou de importar; false = usuário voltou depois */
  recemImportado?: boolean;
  onConfigurar: (id: IdConfigPreparacaoPrecificacao) => void;
  className?: string;
};

export function PrepareSuaPrecificacao({
  progresso,
  adiados = [],
  recemImportado = true,
  onConfigurar,
  className,
}: PrepareSuaPrecificacaoProps) {
  const navigate = useNavigate();
  const conducao = useMemo(
    () => montarConducaoPreparacaoPrecificacao(progresso, adiados),
    [progresso, adiados],
  );
  const { itens, concluidas, total, completo, proximaId } = conducao;

  if (completo) {
    return (
      <div className={cn('space-y-4 rounded-lg border px-4 py-4', className)}>
        <div className="space-y-1">
          <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
            <IconeStatusImportacao nivel="ok" />
            Sua precificação está configurada
          </h3>
          <p className="text-sm text-positive-surface-foreground font-medium">
            ✓ {concluidas} de {total} configurações concluídas
          </p>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Agora o CustoCerto possui as principais informações para calcular seus preços.
          </p>
        </div>
        <Button type="button" onClick={() => navigate('/precificacao')}>
          Ver minha precificação
        </Button>
      </div>
    );
  }

  return (
    <div className={cn('space-y-4 rounded-lg border px-4 py-4', className)}>
      <div className="space-y-1">
        <h3 className="text-base font-semibold text-foreground">
          {recemImportado ? 'Prepare sua precificação' : 'Continue preparando sua precificação'}
        </h3>
        <p className="text-sm text-muted-foreground leading-relaxed">
          {recemImportado
            ? 'A importação terminou. Agora vamos completar algumas informações para o CustoCerto calcular seus preços corretamente.'
            : 'Você já avançou em algumas configurações. Continue de onde parou.'}
        </p>
        <p className="text-sm font-medium text-foreground">
          {concluidas} de {total} configurações concluídas
        </p>
      </div>

      <ul className="space-y-3">
        {itens.map((item) => {
          const isProxima = item.papel === 'proximo' && item.id === proximaId;
          const isConcluido = item.papel === 'concluido';
          const isAdiado = item.papel === 'adiado';

          return (
            <li
              key={item.id}
              className={cn(
                'space-y-2 rounded-md border px-3 py-3 transition-colors',
                isProxima && 'border-primary/40 bg-primary/5 shadow-sm',
                isConcluido && 'border-transparent bg-muted/10 opacity-90',
                isAdiado && 'bg-muted/10',
                !isProxima && !isConcluido && !isAdiado && 'bg-muted/10',
              )}
            >
              {isProxima ? (
                <p className="text-[10px] font-semibold uppercase tracking-wide text-primary">
                  Próximo passo
                </p>
              ) : null}
              {item.etiqueta && !isProxima ? (
                <p
                  className={cn(
                    'text-[10px] font-semibold uppercase tracking-wide',
                    isConcluido
                      ? 'text-positive-surface-foreground'
                      : isAdiado
                        ? 'text-muted-foreground'
                        : 'text-muted-foreground',
                  )}
                >
                  {item.etiqueta}
                </p>
              ) : null}

              <div className="flex items-start gap-2">
                {isConcluido ? (
                  <IconeStatusImportacao nivel="ok" className="mt-0.5" />
                ) : isProxima ? (
                  <span
                    className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-primary"
                    aria-hidden
                  />
                ) : (
                  <span
                    className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full border border-muted-foreground/40"
                    aria-hidden
                  />
                )}
                <div className="min-w-0 flex-1 space-y-1">
                  <p
                    className={cn(
                      'text-sm font-medium',
                      isConcluido
                        ? 'text-positive-surface-foreground'
                        : 'text-foreground',
                    )}
                  >
                    {isConcluido ? item.rotuloConcluido : item.rotuloPendente}
                  </p>
                  {!isConcluido ? (
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {item.explicacao}
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground">Configurado</p>
                  )}
                </div>
              </div>

              {!isConcluido ? (
                <Button
                  type="button"
                  size="sm"
                  variant={isProxima ? 'default' : 'outline'}
                  className={cn(!isProxima && 'text-muted-foreground')}
                  onClick={() => onConfigurar(item.id)}
                >
                  {isProxima ? `${ACAO_ROTULO[item.id]} →` : ACAO_ROTULO[item.id]}
                </Button>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
