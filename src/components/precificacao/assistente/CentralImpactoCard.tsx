import { AlertTriangle, ArrowRight, ChevronDown, ChevronUp, CheckCircle2 } from 'lucide-react';
import {
  formatarRotuloOrigemImpacto,
  type CentralImpactoPrecificacao,
} from '@/lib/precificacao/eventosImpactoPrecificacao';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';

const classesCardImpacto =
  'border border-orange-400/55 bg-orange-50/45 dark:bg-orange-950/20 shadow-sm';

type CentralImpactoCardProps = {
  impacto: CentralImpactoPrecificacao;
  recolhido: boolean;
  revisaoIniciada: boolean;
  onRecolhidoChange: (recolhido: boolean) => void;
  onRevisar: () => void;
  onVerDetalhes: () => void;
};

export function CentralImpactoCard({
  impacto,
  recolhido,
  revisaoIniciada,
  onRecolhidoChange,
  onRevisar,
  onVerDetalhes,
}: CentralImpactoCardProps) {
  const rotuloOrigem = formatarRotuloOrigemImpacto(impacto.detalhesModal.tipo);
  const emProgresso = impacto.modo === 'progresso';
  const podeRecolher = revisaoIniciada;

  if (recolhido && podeRecolher) {
    return (
      <Card className={classesCardImpacto}>
        <CardContent className="py-3 px-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex items-start gap-2 min-w-0 flex-1">
              <AlertTriangle size={18} className="shrink-0 text-orange-600 mt-0.5" />
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">
                  Impacto da {impacto.ingredienteAlterado.toLowerCase()}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {impacto.produtosRevisadosTotal} de {impacto.produtosAfetadosTotal} produtos
                  revisados
                  {impacto.produtosPendentesRevisao > 0 &&
                    ` · ${impacto.produtosPendentesRevisao} pendente${impacto.produtosPendentesRevisao === 1 ? '' : 's'}`}
                </p>
              </div>
            </div>
            <div className="flex gap-2 shrink-0">
              <Button type="button" size="sm" variant="outline" onClick={() => onRecolhidoChange(false)}>
                <ChevronDown size={14} className="mr-1" />
                Expandir
              </Button>
              <Button type="button" size="sm" onClick={onRevisar} className="bg-orange-600 hover:bg-orange-700">
                Revisar
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={classesCardImpacto}>
      <CardContent className="pt-5 pb-5 space-y-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-orange-100/90 dark:bg-orange-900/35">
            <AlertTriangle size={22} className="text-orange-600" />
          </div>
          <div className="space-y-3 min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-orange-950 dark:text-orange-50">
                  {impacto.titulo}
                </h3>
                <p className="text-sm leading-relaxed">{impacto.mensagemPrincipal}</p>
              </div>
              {podeRecolher && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="shrink-0 h-8 px-2 text-muted-foreground"
                  onClick={() => onRecolhidoChange(true)}
                >
                  <ChevronUp size={16} className="mr-1" />
                  Recolher
                </Button>
              )}
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">{rotuloOrigem}</dt>
                <dd className="font-medium mt-0.5">{impacto.ingredienteAlterado}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Data da alteração</dt>
                <dd className="font-medium mt-0.5">{impacto.dataAlteracao}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Produtos afetados</dt>
                <dd className="font-medium mt-0.5">{impacto.produtosAfetadosTotal}</dd>
              </div>
            </dl>

            {impacto.percentualAlteracao && (
              <p className="text-xs text-muted-foreground">
                Variação de preço: {impacto.percentualAlteracao}
              </p>
            )}

            {(emProgresso || impacto.produtosRevisadosTotal > 0) && (
              <div className="space-y-2 rounded-lg border border-orange-200/60 bg-background/60 p-3">
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  <span>
                    <span className="text-muted-foreground">Revisados: </span>
                    <span className="font-semibold">{impacto.produtosRevisadosTotal}</span>
                  </span>
                  <span>
                    <span className="text-muted-foreground">Pendentes: </span>
                    <span className="font-semibold text-orange-700 dark:text-orange-400">
                      {impacto.produtosPendentesRevisao}
                    </span>
                  </span>
                  <span>
                    <span className="text-muted-foreground">Concluído: </span>
                    <span className="font-semibold">{impacto.percentualConcluido}%</span>
                  </span>
                </div>
                <Progress value={impacto.percentualConcluido} className="h-1.5" />
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <Button
            type="button"
            size="sm"
            onClick={onRevisar}
            className="gap-1.5 bg-orange-600 hover:bg-orange-700 text-white"
          >
            Revisar produtos
            <ArrowRight size={14} aria-hidden />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="bg-background/70 border-orange-200/70"
            onClick={onVerDetalhes}
          >
            Ver detalhes
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

type ImpactoConcluidoCardProps = {
  ingrediente: string;
};

export function ImpactoConcluidoCard({ ingrediente }: ImpactoConcluidoCardProps) {
  return (
    <Card className="border border-positive-surface-foreground/35 bg-positive-surface/20 shadow-sm">
      <CardContent className="py-4 px-5">
        <div className="flex items-center gap-3">
          <CheckCircle2 size={22} className="text-positive-surface-foreground shrink-0" />
          <div>
            <p className="font-semibold">Revisão concluída</p>
            <p className="text-sm text-muted-foreground mt-0.5">
              Todos os produtos impactados pela alteração em {ingrediente} foram revisados.
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
