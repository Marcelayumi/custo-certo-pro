import { describe, expect, it } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useBulkSelection } from '@/hooks/useBulkSelection';
import {
  mensagemFeedbackBulkDelete,
  particionarExclusaoBulk,
} from '@/lib/bulkDelete/particionarExclusao';

describe('useBulkSelection', () => {
  it('selecionar todos visíveis usa apenas idsVisiveis', () => {
    const { result } = renderHook(() =>
      useBulkSelection(['a', 'b', 'c', 'd'], ['a', 'b']),
    );

    act(() => {
      result.current.ativar();
      result.current.selecionarTodosVisiveis();
    });

    expect(result.current.idsSelecionados.sort()).toEqual(['a', 'b']);
    expect(result.current.quantidade).toBe(2);
  });

  it('toggle e limpar seleção', () => {
    const { result } = renderHook(() => useBulkSelection(['a', 'b'], ['a', 'b']));
    act(() => {
      result.current.ativar();
      result.current.toggle('a');
      result.current.toggle('b');
    });
    expect(result.current.quantidade).toBe(2);
    act(() => result.current.desmarcarTodos());
    expect(result.current.quantidade).toBe(0);
  });
});

describe('particionarExclusaoBulk', () => {
  it('separa liberados e bloqueados', () => {
    const r = particionarExclusaoBulk({
      itens: [
        { id: '1', nome: 'A' },
        { id: '2', nome: 'B' },
      ],
      idsSelecionados: ['1', '2'],
      motivoBloqueio: (i) => (i.id === '2' ? 'Em uso' : null),
    });
    expect(r.liberados).toHaveLength(1);
    expect(r.bloqueados).toEqual([{ id: '2', nome: 'B', motivo: 'Em uso' }]);
  });
});

describe('mensagemFeedbackBulkDelete', () => {
  it('monta feedback parcial', () => {
    expect(mensagemFeedbackBulkDelete(5, 2, 'ingrediente')).toContain('5');
    expect(mensagemFeedbackBulkDelete(5, 2, 'ingrediente')).toContain('2');
  });
});
