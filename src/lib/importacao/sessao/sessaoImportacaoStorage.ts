/**
 * Persistência da Sessão de Importação (localStorage).
 * Sobrevive à navegação entre módulos e ao retorno posterior à Central.
 */

import type { SessaoImportacao } from '@/lib/importacao/sessao/tiposSessaoImportacao';

const STORAGE_PREFIX = 'custocerto:sessao-importacao:';

function storageKey(tenantId: string): string {
  return `${STORAGE_PREFIX}${tenantId}`;
}

export function carregarSessaoImportacao(
  tenantId: string | null | undefined,
): SessaoImportacao | null {
  if (!tenantId || typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(storageKey(tenantId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SessaoImportacao;
    if (!parsed?.id || parsed.tenantId !== tenantId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function salvarSessaoImportacao(sessao: SessaoImportacao): void {
  if (!sessao.tenantId || typeof window === 'undefined') return;
  try {
    localStorage.setItem(storageKey(sessao.tenantId), JSON.stringify(sessao));
  } catch {
    /* quota / private mode */
  }
}

export function encerrarSessaoImportacao(tenantId: string | null | undefined): void {
  if (!tenantId || typeof window === 'undefined') return;
  try {
    localStorage.removeItem(storageKey(tenantId));
  } catch {
    /* ignore */
  }
}

export function marcarClassificacaoConfirmadaNaSessao(
  tenantId: string | null | undefined,
): SessaoImportacao | null {
  const sessao = carregarSessaoImportacao(tenantId);
  if (!sessao || sessao.status !== 'ativa') return sessao;
  const atualizada: SessaoImportacao = {
    ...sessao,
    classificacaoConfirmada: true,
    marcos: sessao.marcos.map((m) =>
      m.id === 'classificacao-inteligente' ? { ...m, concluido: true } : m,
    ),
    pendencias: sessao.pendencias.filter((p) => p.consulta !== 'classificacao-inteligente'),
  };
  salvarSessaoImportacao(atualizada);
  return atualizada;
}
