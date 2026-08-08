/**
 * Suporte preparado para badges contextuais de atualização de insumos.
 * Por enquanto não exibe nada — a resolução futura usará updated_at / histórico de preço.
 */
export type StatusBadgeAtualizacaoInsumo =
  | 'atualizado-hoje'
  | 'reajustado'
  | 'sem-atualizacao-longa';

export type BadgeAtualizacaoInsumoMeta = {
  status: StatusBadgeAtualizacaoInsumo;
  label: string;
  className: string;
};

const META_POR_STATUS: Record<StatusBadgeAtualizacaoInsumo, BadgeAtualizacaoInsumoMeta> = {
  'atualizado-hoje': {
    status: 'atualizado-hoje',
    label: 'Atualizado hoje',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
  reajustado: {
    status: 'reajustado',
    label: 'Reajustado',
    className: 'border-sky-200 bg-sky-50 text-sky-800',
  },
  'sem-atualizacao-longa': {
    status: 'sem-atualizacao-longa',
    label: 'Sem atualização há muito tempo',
    className: 'border-amber-200 bg-amber-50 text-amber-900',
  },
};

/**
 * Resolve se um badge de atualização deve aparecer.
 * Retorna `null` até existir regra de negócio (Assistente Inteligente).
 */
export function resolverBadgeAtualizacaoInsumo(
  _updatedAt: string | null | undefined,
): BadgeAtualizacaoInsumoMeta | null {
  void _updatedAt;
  return null;
}

export function metaBadgeAtualizacaoInsumo(
  status: StatusBadgeAtualizacaoInsumo,
): BadgeAtualizacaoInsumoMeta {
  return META_POR_STATUS[status];
}

function inicioDoDia(data: Date): Date {
  return new Date(data.getFullYear(), data.getMonth(), data.getDate());
}

/**
 * Texto relativo discreto para "Última atualização" no card expandido.
 * Exemplos: Hoje · Há 12 dias · Há 3 meses
 */
export function formatarUltimaAtualizacaoRelativa(
  iso: string | null | undefined,
  agora: Date = new Date(),
): string {
  if (!iso) return '—';
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return '—';

  const dias = Math.round(
    (inicioDoDia(agora).getTime() - inicioDoDia(data).getTime()) / (24 * 60 * 60 * 1000),
  );

  if (dias <= 0) return 'Hoje';
  if (dias === 1) return 'Há 1 dia';
  if (dias < 30) return `Há ${dias} dias`;

  const meses = Math.floor(dias / 30);
  if (meses === 1) return 'Há 1 mês';
  if (meses < 12) return `Há ${meses} meses`;

  const anos = Math.floor(meses / 12);
  if (anos === 1) return 'Há 1 ano';
  return `Há ${anos} anos`;
}
