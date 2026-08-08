import { useState } from 'react';
import { CheckCircle2, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { ModalPendenciasProdutos } from '@/components/produtos/ModalPendenciasProdutos';
import {
  itensResumoCardOrdenados,
  montarResumoContagensAssistente,
  type ConquistaAssistenteCatalogo,
  type PendenciaAssistenteCatalogo,
  type ResumoAssistenteCatalogo,
} from '@/lib/assistente/assistenteCatalogo';
import { ROTULO_CTA_RESOLVER } from '@/lib/assistente/assistenteNomenclatura';
import { IconeStatusImportacao } from '@/components/importacao/IconeStatusImportacao';
import { cn } from '@/lib/utils';

const estilos = {
  positive: 'border-positive-surface-foreground/30 bg-positive-surface/40',
  attention: 'border-attention-surface-foreground/30 bg-attention-surface/40',
} as const;

type AssistenteInteligenteProdutosProps = {
  resumo: ResumoAssistenteCatalogo;
  onResolverPendencia: (id: string) => void;
};

function ListaGrupoAssistente({
  titulo,
  itens,
  nivel,
}: {
  titulo: string;
  itens: PendenciaAssistenteCatalogo[];
  nivel: 'bloqueio' | 'atencao';
}) {
  if (itens.length === 0) return null;
  return (
    <div className="space-y-1.5">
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
      <ul className="space-y-1 text-sm text-muted-foreground">
        {itens.map((item) => (
          <li key={item.id} className="flex gap-2 items-start">
            <IconeStatusImportacao nivel={nivel} size={14} className="mt-0.5 shrink-0" />
            <span>{item.texto}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ListaConquistasAssistente({ itens }: { itens: ConquistaAssistenteCatalogo[] }) {
  if (itens.length === 0) return null;
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-semibold uppercase tracking-wide text-positive-surface-foreground">
        Conquistas ({itens.length})
      </p>
      <ul className="space-y-1 text-sm text-muted-foreground">
        {itens.map((item) => (
          <li key={item.id} className="flex gap-2 items-start">
            <IconeStatusImportacao nivel="ok" size={14} className="mt-0.5 shrink-0" />
            <span>{item.texto}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Card unificado: Resumo → Pendências → Recomendações → Conquistas.
 * Usado em Produtos e Ficha Técnica (mesma identidade visual).
 */
export function AssistenteInteligenteProdutos({
  resumo,
  onResolverPendencia,
}: AssistenteInteligenteProdutosProps) {
  const [modalAberto, setModalAberto] = useState(false);
  const possuiAcoes = resumo.pendencias.length > 0;
  const { pendencias, recomendacoes, conquistas } = itensResumoCardOrdenados(resumo);
  const contagensTexto = montarResumoContagensAssistente({
    pendencias: resumo.contagemPendencias ?? pendencias.length,
    recomendacoes: resumo.contagemRecomendacoes ?? recomendacoes.length,
    conquistas: resumo.contagemConquistas ?? conquistas.length,
  });
  const Icone = resumo.semantico === 'positive' ? CheckCircle2 : Sparkles;

  return (
    <>
      <Card className={cn('shadow-sm', estilos[resumo.semantico])}>
        <CardContent className="px-5 py-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border bg-background/80">
              <Icone
                size={20}
                className={cn(
                  resumo.semantico === 'positive'
                    ? 'text-positive-surface-foreground'
                    : 'text-primary',
                )}
                aria-hidden
              />
            </div>

            <div className="min-w-0 flex-1 space-y-2.5">
              <div className="space-y-1">
                <h2 className="text-base font-semibold tracking-tight text-foreground">
                  {resumo.titulo}
                </h2>
                {contagensTexto ? (
                  <p className="text-sm font-medium text-foreground">{contagensTexto}</p>
                ) : null}
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {resumo.mensagemPrincipal}
                </p>
              </div>

              {pendencias.length > 0 || recomendacoes.length > 0 || conquistas.length > 0 ? (
                <div className="space-y-3">
                  <ListaGrupoAssistente
                    titulo="Pendências"
                    itens={pendencias}
                    nivel="bloqueio"
                  />
                  <ListaGrupoAssistente
                    titulo="Recomendações"
                    itens={recomendacoes}
                    nivel="atencao"
                  />
                  <ListaConquistasAssistente itens={conquistas} />
                </div>
              ) : null}

              {resumo.progresso ? (
                <div className="max-w-md space-y-1.5">
                  <p className="text-xs text-muted-foreground">{resumo.progresso.rotulo}</p>
                  <Progress value={resumo.progresso.percentual} className="h-1.5" />
                  <p className="text-[11px] text-muted-foreground">{resumo.progresso.detalhe}</p>
                </div>
              ) : null}

              {possuiAcoes ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="bg-background/80"
                  onClick={() => setModalAberto(true)}
                >
                  {ROTULO_CTA_RESOLVER}
                </Button>
              ) : null}
            </div>
          </div>
        </CardContent>
      </Card>

      <ModalPendenciasProdutos
        aberto={modalAberto}
        onAbertoChange={setModalAberto}
        resumo={resumo}
        onResolver={onResolverPendencia}
      />
    </>
  );
}
