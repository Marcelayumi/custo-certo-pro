import { Link } from 'react-router-dom';
import { IconeStatusImportacao } from '@/components/importacao/IconeStatusImportacao';
import { cn } from '@/lib/utils';

export type ItemProximoPassoImportacao = {
  id: string;
  rotulo: string;
  concluido?: boolean;
  to?: string;
};

const PADRAO: ItemProximoPassoImportacao[] = [
  { id: 'categorias', rotulo: 'Organizar categorias', to: '/produtos' },
  { id: 'canais', rotulo: 'Configurar canais de venda', to: '/precificacao' },
  { id: 'metas', rotulo: 'Definir metas', to: '/metas' },
];

type ProximosPassosImportacaoProps = {
  itens?: ItemProximoPassoImportacao[];
  className?: string;
};

/**
 * Recomendações opcionais pós-importação (não fazem parte do onboarding principal).
 */
export function ProximosPassosImportacao({
  itens = PADRAO,
  className,
}: ProximosPassosImportacaoProps) {
  return (
    <div className={cn('space-y-3 rounded-lg border bg-muted/20 px-4 py-4', className)}>
      <div>
        <p className="text-sm font-semibold text-foreground">Para aproveitar melhor o CustoCerto</p>
        <p className="text-xs text-muted-foreground">
          Recomendações opcionais — você pode fazer quando quiser.
        </p>
      </div>
      <ul className="space-y-2">
        {itens.map((item) => {
          const conteudo = (
            <span className="flex items-center gap-2 text-sm">
              <IconeStatusImportacao
                nivel={item.concluido ? 'ok' : 'atencao'}
                size={14}
                className={item.concluido ? undefined : 'opacity-40'}
              />
              <span
                className={cn(
                  item.concluido ? 'text-positive-surface-foreground' : 'text-foreground',
                  item.to && !item.concluido && 'underline-offset-2 group-hover:underline',
                )}
              >
                {item.rotulo}
              </span>
            </span>
          );

          if (item.to && !item.concluido) {
            return (
              <li key={item.id}>
                <Link to={item.to} className="group block rounded-md px-1 py-0.5 hover:bg-muted/50">
                  {conteudo}
                </Link>
              </li>
            );
          }

          return <li key={item.id}>{conteudo}</li>;
        })}
      </ul>
    </div>
  );
}
