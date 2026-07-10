import { cn } from '@/lib/utils';
import type { FiltroPrecificacao } from '@/lib/precificacao/painelPrecificacao';

const badgeSemantico = {
  positive: 'bg-positive-surface text-positive-surface-foreground border-positive-surface-foreground/30',
  attention: 'bg-attention-surface text-attention-surface-foreground border-attention-surface-foreground/30',
  neutral: 'bg-neutral-surface text-neutral-surface-foreground border-neutral-surface-foreground/30',
  critical: 'bg-critical-surface text-critical-surface-foreground border-critical-surface-foreground/30',
} as const;

type CardIndicadorFiltroProps = {
  filtro: FiltroPrecificacao;
  rotulo: string;
  valor: number;
  semantico: keyof typeof badgeSemantico;
  ativo: boolean;
  onSelecionar: (filtro: FiltroPrecificacao) => void;
};

export function CardIndicadorFiltro({
  filtro,
  rotulo,
  valor,
  semantico,
  ativo,
  onSelecionar,
}: CardIndicadorFiltroProps) {
  return (
    <button
      type="button"
      onClick={() => onSelecionar(filtro)}
      aria-pressed={ativo}
      className={cn(
        'rounded-lg border p-4 text-left w-full transition-all duration-200',
        'cursor-pointer hover:shadow-md hover:-translate-y-0.5 active:scale-[0.99]',
        badgeSemantico[semantico],
        ativo && 'ring-2 ring-primary shadow-md -translate-y-0.5',
      )}
    >
      <p className="text-xs text-muted-foreground">{rotulo}</p>
      <p className="text-2xl font-bold mt-1">{valor}</p>
    </button>
  );
}
