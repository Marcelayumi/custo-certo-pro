import { describe, expect, it } from 'vitest';
import {
  CATEGORIAS_DESPESA_VARIAVEL,
  categoriaDespesaApiParaLegado,
  categoriaDespesaLegadoParaApi,
  isCategoriaDespesaVariavelLegado,
} from './categoriasDespesaVariavel';

describe('categoriasDespesaVariavel', () => {
  it('expõe exatamente quatro categorias fixas', () => {
    expect(CATEGORIAS_DESPESA_VARIAVEL).toHaveLength(4);
    expect(CATEGORIAS_DESPESA_VARIAVEL.map((c) => c.id)).toEqual([
      'ingredientes',
      'embalagens_descartaveis',
      'limpeza_higiene',
      'outros',
    ]);
  });

  it('converte legado ↔ API de forma bidirecional', () => {
    for (const categoria of CATEGORIAS_DESPESA_VARIAVEL) {
      expect(categoriaDespesaLegadoParaApi(categoria.id)).toBe(categoria.api);
      expect(categoriaDespesaApiParaLegado(categoria.api)).toBe(categoria.id);
    }
  });

  it('valida slug legado conhecido', () => {
    expect(isCategoriaDespesaVariavelLegado('ingredientes')).toBe(true);
    expect(isCategoriaDespesaVariavelLegado('personalizada')).toBe(false);
    expect(isCategoriaDespesaVariavelLegado('')).toBe(false);
  });
});
