import { describe, expect, it } from 'vitest';
import { ordenarAlfabeticamentePorNome } from './ordenacao';

describe('ordenacao', () => {
  it('ordena listas alfabeticamente por nome', () => {
    const lista = [{ nome: 'Zebra' }, { nome: 'Abacaxi' }, { nome: 'Manga' }];
    expect(ordenarAlfabeticamentePorNome(lista).map((i) => i.nome)).toEqual([
      'Abacaxi',
      'Manga',
      'Zebra',
    ]);
  });
});
