import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { AssistenteImportacao } from '@/components/importacao/AssistenteImportacao';
import { IconeStatusImportacao } from '@/components/importacao/IconeStatusImportacao';
import {
  INTRO_ASSISTENTE_IMPORTACAO,
  PASSOS_ASSISTENTE_IMPORTACAO,
} from '@/lib/importacao/assistente/conteudoAssistenteImportacaoGuiado';
import { cn } from '@/lib/utils';

type AssistenteImportacaoGuiadoProps = {
  onConcluir: () => void;
  onPular?: () => void;
};

export function AssistenteImportacaoGuiado({
  onConcluir,
  onPular,
}: AssistenteImportacaoGuiadoProps) {
  const [indice, setIndice] = useState<-1 | number>(-1); // -1 = intro
  const total = PASSOS_ASSISTENTE_IMPORTACAO.length;
  const passo = indice >= 0 ? PASSOS_ASSISTENTE_IMPORTACAO[indice] : null;

  if (indice < 0) {
    return (
      <div className="space-y-5">
        <AssistenteImportacao
          semantico="positive"
          mensagem={[
            'Vou te mostrar a ordem certa para importar.',
            'Assim evitamos a maioria dos erros e a precificação fica mais precisa.',
          ]}
        />
        <div className="space-y-3 rounded-lg border bg-muted/20 px-4 py-5">
          <h2 className="text-lg font-semibold text-foreground">
            {INTRO_ASSISTENTE_IMPORTACAO.titulo}
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {INTRO_ASSISTENTE_IMPORTACAO.texto}
          </p>
          <p className="text-xs text-muted-foreground">
            Tempo estimado de leitura: {INTRO_ASSISTENTE_IMPORTACAO.tempoLeitura}
          </p>
        </div>
        <div className="space-y-2 rounded-lg border border-dashed bg-background/60 px-4 py-4">
          <h3 className="text-sm font-semibold text-foreground">
            {INTRO_ASSISTENTE_IMPORTACAO.antesDeComecar.titulo}
          </h3>
          {INTRO_ASSISTENTE_IMPORTACAO.antesDeComecar.textos.map((texto) => (
            <p key={texto} className="text-sm leading-relaxed text-muted-foreground">
              {texto}
            </p>
          ))}
          <p className="text-xs leading-relaxed text-muted-foreground pt-1">
            {INTRO_ASSISTENTE_IMPORTACAO.ordemResumo}
          </p>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          {onPular ? (
            <Button type="button" variant="ghost" onClick={onPular}>
              Pular introdução
            </Button>
          ) : null}
          <Button type="button" onClick={() => setIndice(0)}>
            Começar
          </Button>
        </div>
      </div>
    );
  }

  if (!passo) return null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          Passo {indice + 1} de {total}
        </span>
        <div className="flex gap-1">
          {PASSOS_ASSISTENTE_IMPORTACAO.map((p, i) => (
            <span
              key={p.id}
              className={cn(
                'h-1.5 w-5 rounded-full',
                i <= indice ? 'bg-primary' : 'bg-muted',
              )}
              aria-hidden
            />
          ))}
        </div>
      </div>

      <div className="space-y-3 rounded-lg border px-4 py-4">
        <div className="space-y-1">
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            {passo.opcional ? 'Opcional' : `Etapa ${indice + 1}`}
          </p>
          <h3 className="text-base font-semibold text-foreground">{passo.titulo}</h3>
          <p className="text-sm leading-relaxed text-muted-foreground">{passo.descricao}</p>
        </div>

        {passo.itens && passo.itens.length > 0 ? (
          <ul className="flex flex-wrap gap-1.5">
            {passo.itens.map((item) => (
              <li
                key={item}
                className="rounded-full border bg-muted/30 px-2.5 py-0.5 text-xs text-foreground"
              >
                {item}
              </li>
            ))}
          </ul>
        ) : null}

        {passo.exemplos?.map((ex) => (
          <div key={ex.titulo} className="rounded-md border bg-muted/20 px-3 py-2.5 space-y-1">
            <p className="text-sm font-medium text-foreground">{ex.titulo}</p>
            {ex.linhas.map((linha) => (
              <p key={linha} className="text-xs text-muted-foreground">
                {linha}
              </p>
            ))}
          </div>
        ))}

        {passo.destaque ? (
          <div className="flex gap-2 rounded-md border border-attention-surface-foreground/30 bg-attention-surface/20 px-3 py-2.5 text-sm text-attention-surface-foreground">
            <IconeStatusImportacao nivel="atencao" className="mt-0.5" />
            <p className="leading-relaxed">{passo.destaque}</p>
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap justify-between gap-2">
        <Button
          type="button"
          variant="ghost"
          onClick={() => setIndice((i) => (i <= 0 ? -1 : i - 1))}
        >
          Voltar
        </Button>
        <div className="flex flex-wrap gap-2">
          {onPular ? (
            <Button type="button" variant="outline" onClick={onPular}>
              Ir para importação
            </Button>
          ) : null}
          {indice < total - 1 ? (
            <Button type="button" onClick={() => setIndice((i) => i + 1)}>
              Próximo
            </Button>
          ) : (
            <Button type="button" onClick={onConcluir}>
              Entendi, vamos importar
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
