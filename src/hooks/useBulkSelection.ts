import { useCallback, useEffect, useMemo, useState } from 'react';

/**
 * Seleção em massa para exclusão.
 * - `idsElegiveis`: IDs do filtro/busca atual (podem incluir colapsados).
 * - `idsVisiveis`: IDs atualmente exibidos — usados em "Selecionar todos visíveis".
 */
export function useBulkSelection(idsElegiveis: string[], idsVisiveis?: string[]) {
  const [modoSelecao, setModoSelecao] = useState(false);
  const [selecionados, setSelecionados] = useState<Set<string>>(() => new Set());

  const idsParaSelecionarTodos = idsVisiveis ?? idsElegiveis;

  // Remove da seleção IDs que saíram do filtro/busca
  useEffect(() => {
    const elegiveis = new Set(idsElegiveis);
    setSelecionados((prev) => {
      let mudou = false;
      const next = new Set<string>();
      for (const id of prev) {
        if (elegiveis.has(id)) next.add(id);
        else mudou = true;
      }
      return mudou ? next : prev;
    });
  }, [idsElegiveis]);

  const ativar = useCallback(() => {
    setModoSelecao(true);
    setSelecionados(new Set());
  }, []);

  const cancelar = useCallback(() => {
    setModoSelecao(false);
    setSelecionados(new Set());
  }, []);

  const toggle = useCallback((id: string) => {
    setSelecionados((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const selecionarTodosVisiveis = useCallback(() => {
    setSelecionados(new Set(idsParaSelecionarTodos));
  }, [idsParaSelecionarTodos]);

  /** Alias legado — seleciona apenas os visíveis. */
  const selecionarTodos = selecionarTodosVisiveis;

  const desmarcarTodos = useCallback(() => {
    setSelecionados(new Set());
  }, []);

  const removerIds = useCallback((ids: string[]) => {
    if (ids.length === 0) return;
    const remover = new Set(ids);
    setSelecionados((prev) => {
      const next = new Set(prev);
      for (const id of remover) next.delete(id);
      return next;
    });
  }, []);

  const quantidade = selecionados.size;
  const todosVisiveisSelecionados =
    idsParaSelecionarTodos.length > 0 &&
    idsParaSelecionarTodos.every((id) => selecionados.has(id));

  const idsSelecionados = useMemo(() => Array.from(selecionados), [selecionados]);

  return {
    modoSelecao,
    ativar,
    cancelar,
    toggle,
    selecionarTodos,
    selecionarTodosVisiveis,
    desmarcarTodos,
    removerIds,
    selecionados,
    idsSelecionados,
    quantidade,
    todosSelecionados: todosVisiveisSelecionados,
    totalElegiveis: idsElegiveis.length,
    totalVisiveis: idsParaSelecionarTodos.length,
  };
}
