import { Cake, FlaskConical, Package, Sandwich, ShoppingBag, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Categorias de catálogo com ícone oficial único no CustoCerto. */
export type CategoriaCatalogo = 'doce' | 'salgado' | 'preparo' | 'revenda' | 'outros';

const ICONE_POR_CATEGORIA: Record<CategoriaCatalogo, LucideIcon> = {
  doce: Cake,
  salgado: Sandwich,
  preparo: FlaskConical,
  revenda: ShoppingBag,
  outros: Package,
};

type CategoryIconProps = {
  category: CategoriaCatalogo;
  /**
   * Moldura padrão do catálogo (fundo cinza, borda, rounded-xl).
   * Use `false` quando o container pai já aplica a moldura.
   */
  framed?: boolean;
  /** Tamanho do ícone Lucide em px. Padrão 20 (cabeçalhos). */
  size?: number;
  className?: string;
};

/**
 * Ícone oficial de categoria do CustoCerto.
 * Usar em Produtos, Ficha Técnica, Precificação, Dashboard e Relatórios.
 */
export function CategoryIcon({
  category,
  framed = true,
  size = 20,
  className,
}: CategoryIconProps) {
  const Icone = ICONE_POR_CATEGORIA[category];
  const glyph = <Icone size={size} strokeWidth={1.75} aria-hidden />;

  if (!framed) {
    return (
      <span className={cn('inline-flex text-muted-foreground', className)} aria-hidden>
        {glyph}
      </span>
    );
  }

  return (
    <span
      className={cn(
        'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-neutral-surface-foreground/15 bg-neutral-surface/50 text-muted-foreground',
        className,
      )}
      aria-hidden
    >
      {glyph}
    </span>
  );
}

/** Acesso ao componente Lucide da categoria (casos avançados). */
export function iconeLucideCategoria(category: CategoriaCatalogo): LucideIcon {
  return ICONE_POR_CATEGORIA[category];
}
