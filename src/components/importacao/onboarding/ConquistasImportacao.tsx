import { IconeStatusImportacao } from '@/components/importacao/IconeStatusImportacao';
import { cn } from '@/lib/utils';

export type ItemConquistaImportacao = {
  id: string;
  texto: string;
};

type ConquistasImportacaoProps = {
  itens: ItemConquistaImportacao[];
  className?: string;
  titulo?: string;
};

/** Lista compacta de conquistas já calculadas — sem novos cálculos de negócio. */
export function ConquistasImportacao({
  itens,
  className,
  titulo,
}: ConquistasImportacaoProps) {
  const visiveis = itens.filter((i) => i.texto.trim());
  if (visiveis.length === 0) return null;

  return (
    <div className={cn('space-y-2 rounded-lg border bg-muted/20 px-4 py-3', className)}>
      {titulo ? <p className="text-sm font-medium text-foreground">{titulo}</p> : null}
      <ul className="space-y-1.5">
        {visiveis.map((item) => (
          <li
            key={item.id}
            className="flex items-start gap-2 text-sm text-positive-surface-foreground"
          >
            <IconeStatusImportacao nivel="ok" className="mt-0.5" size={14} />
            <span>{item.texto}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
