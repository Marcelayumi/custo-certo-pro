import { Badge } from '@/components/ui/badge';
import {
  resolverBadgeAtualizacaoInsumo,
  type BadgeAtualizacaoInsumoMeta,
} from '@/lib/insumos/statusAtualizacaoInsumo';
import { cn } from '@/lib/utils';

type BadgeStatusAtualizacaoInsumoProps = {
  updatedAt?: string | null;
  /** Override opcional para testes / futuro disparo explícito */
  meta?: BadgeAtualizacaoInsumoMeta | null;
  className?: string;
};

/**
 * Slot visual para badges futuras (Atualizado hoje, Reajustado, Sem atualização…).
 * Não renderiza nada enquanto não houver dados que justifiquem exibição.
 */
export function BadgeStatusAtualizacaoInsumo({
  updatedAt,
  meta,
  className,
}: BadgeStatusAtualizacaoInsumoProps) {
  const resolvido = meta === undefined ? resolverBadgeAtualizacaoInsumo(updatedAt) : meta;
  if (!resolvido) return null;

  return (
    <Badge
      variant="outline"
      className={cn(
        'h-5 px-1.5 text-[10px] font-medium',
        resolvido.className,
        className,
      )}
    >
      {resolvido.label}
    </Badge>
  );
}
