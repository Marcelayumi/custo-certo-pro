import { Link } from 'react-router-dom';
import { IconeStatusImportacao } from '@/components/importacao/IconeStatusImportacao';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type ResumoPendenciasPrecificacaoDados = {
  produtosImportados: number;
  prontosParaPrecificar: number;
  precisamCompra: number;
  precisamTempo: number;
  possuemIngredientesPendentes: number;
};

type ItemPendenciaPrecificacao = {
  id: string;
  texto: string;
  justificativa: string;
  ctaRotulo: string;
  acao: 'compra' | 'tempo' | 'ingredientes';
};

type ResumoPendenciasPrecificacaoProps = {
  dados: ResumoPendenciasPrecificacaoDados;
  onResolverPendencias?: () => void;
  onResolverItem?: (acao: ItemPendenciaPrecificacao['acao']) => void;
  resolverTo?: string;
  className?: string;
};

export function ResumoPendenciasPrecificacao({
  dados,
  onResolverPendencias,
  onResolverItem,
  resolverTo = '/precificacao',
  className,
}: ResumoPendenciasPrecificacaoProps) {
  const pendencias: ItemPendenciaPrecificacao[] = [];
  if (dados.precisamCompra > 0) {
    pendencias.push({
      id: 'compra',
      acao: 'compra',
      texto:
        dados.precisamCompra === 1
          ? '1 ingrediente precisa de dados de compra'
          : `${dados.precisamCompra} ingredientes precisam de dados de compra`,
      justificativa:
        'Sem essas informações o CustoCerto não consegue calcular corretamente o custo desses ingredientes.',
      ctaRotulo: 'Revisar ingredientes',
    });
  }
  if (dados.precisamTempo > 0) {
    pendencias.push({
      id: 'tempo',
      acao: 'tempo',
      texto:
        dados.precisamTempo === 1
          ? '1 produto precisa informar tempo de preparo'
          : `${dados.precisamTempo} produtos precisam informar tempo de preparo`,
      justificativa:
        'Sem tempo de produção a mão de obra não entra no cálculo do custo.',
      ctaRotulo: 'Informar tempo',
    });
  }
  if (dados.possuemIngredientesPendentes > 0) {
    pendencias.push({
      id: 'ingredientes',
      acao: 'ingredientes',
      texto:
        dados.possuemIngredientesPendentes === 1
          ? '1 produto possui ingredientes pendentes'
          : `${dados.possuemIngredientesPendentes} produtos possuem ingredientes pendentes`,
      justificativa:
        'Ingredientes pendentes impedem o cálculo completo do custo da ficha.',
      ctaRotulo: 'Revisar fichas',
    });
  }

  const temPendencia = pendencias.length > 0;

  return (
    <div className={cn('space-y-3 rounded-lg border px-4 py-4', className)}>
      <p className="text-sm font-semibold text-foreground">Situação da precificação</p>
      <ul className="space-y-1.5 text-sm">
        <li className="flex items-center gap-2 text-positive-surface-foreground">
          <IconeStatusImportacao nivel="ok" size={14} />
          {dados.produtosImportados} produto{dados.produtosImportados === 1 ? '' : 's'} no
          catálogo
        </li>
        <li className="flex items-center gap-2 text-positive-surface-foreground">
          <IconeStatusImportacao nivel="ok" size={14} />
          {dados.prontosParaPrecificar} pronto{dados.prontosParaPrecificar === 1 ? '' : 's'}{' '}
          para precificar
        </li>
      </ul>

      {temPendencia ? (
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-critical-surface-foreground">
            Pendências ({pendencias.length})
          </p>
          <ul className="space-y-3 text-sm">
            {pendencias.map((item) => (
              <li key={item.id} className="space-y-1.5">
                <div className="flex items-start gap-2 text-critical-surface-foreground">
                  <IconeStatusImportacao nivel="bloqueio" size={14} className="mt-0.5 shrink-0" />
                  <div className="min-w-0 space-y-1">
                    <p className="font-medium text-foreground">{item.texto}</p>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {item.justificativa}
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 mt-1"
                      onClick={() => {
                        if (onResolverItem) {
                          onResolverItem(item.acao);
                          return;
                        }
                        if (item.acao === 'compra') {
                          // fallback: CTA genérico
                          onResolverPendencias?.();
                          return;
                        }
                        onResolverPendencias?.();
                      }}
                    >
                      {item.ctaRotulo}
                    </Button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {!temPendencia && (onResolverPendencias || resolverTo) ? null : null}

      {temPendencia && !onResolverItem && !onResolverPendencias ? (
        <Button type="button" size="sm" asChild>
          <Link to={resolverTo}>Resolver pendências</Link>
        </Button>
      ) : null}
    </div>
  );
}
