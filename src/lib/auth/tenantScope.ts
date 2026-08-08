import { useAuth } from '@/auth/AuthProvider';

export type TenantId = string;

/** Escopo de cache React Query por tenant (negócio do usuário autenticado). */
export function scopeQueryKey<T extends readonly unknown[]>(
  base: T,
  tenantId: TenantId | null | undefined,
): readonly [...T, string] {
  return [...base, tenantId ?? '__no-tenant__'] as const;
}

/** Identificador do tenant ativo — preferir negocioId do JWT/API. */
export function resolveTenantId(
  user: { negocioId?: string | null; id?: string | null } | null | undefined,
): TenantId | null {
  if (!user) return null;
  const negocioId = user.negocioId?.trim();
  if (negocioId) return negocioId;
  const userId = user.id?.trim();
  return userId || null;
}

export function useTenantId(): TenantId | null {
  const { user } = useAuth();
  return resolveTenantId(user);
}

/** Remove estado persistido no browser que pode vazar entre sessões. */
export function clearTenantBrowserState(): void {
  if (typeof window === 'undefined') return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key?.startsWith('custocerto:')) continue;
      // Preferências de notificação são por userId — não vazar UI, mas preservam no re-login.
      if (key.startsWith('custocerto:notif:')) continue;
      keysToRemove.push(key);
    }
    keysToRemove.forEach((key) => window.localStorage.removeItem(key));
  } catch {
    // ignore quota / private mode
  }
}
