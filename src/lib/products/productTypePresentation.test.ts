import { describe, expect, it } from 'vitest';
import {
  LABEL_BASE_PRODUCAO,
  LABEL_PRODUTO,
  LABEL_PRODUTO_REVENDA,
  getTipoProdutoLabel,
  tipoCadastroParaLegado,
  tipoLegadoParaCadastro,
} from './productTypePresentation';

describe('productTypePresentation', () => {
  it('mapeia tipos legados para labels simplificados', () => {
    expect(getTipoProdutoLabel('unitario')).toBe(LABEL_PRODUTO);
    expect(getTipoProdutoLabel('receita')).toBe(LABEL_PRODUTO);
    expect(getTipoProdutoLabel('preparo')).toBe(LABEL_BASE_PRODUCAO);
    expect(getTipoProdutoLabel('revenda')).toBe(LABEL_PRODUTO_REVENDA);
  });

  it('converte tipo legado para cadastro em 3 opções', () => {
    expect(tipoLegadoParaCadastro('unitario')).toBe('produto');
    expect(tipoLegadoParaCadastro('receita')).toBe('produto');
    expect(tipoLegadoParaCadastro('preparo')).toBe('preparo');
    expect(tipoLegadoParaCadastro('revenda')).toBe('revenda');
  });

  it('mantém regra de rendimento ao salvar produto', () => {
    expect(tipoCadastroParaLegado('produto', 1)).toBe('unitario');
    expect(tipoCadastroParaLegado('produto', 12)).toBe('receita');
    expect(tipoCadastroParaLegado('preparo', 500)).toBe('preparo');
    expect(tipoCadastroParaLegado('revenda', 1)).toBe('revenda');
  });
});
