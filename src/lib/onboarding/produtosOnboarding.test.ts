import { describe, expect, it, beforeEach } from 'vitest';
import {
  deveExibirRecomendacaoIngredientes,
  dismissRecomendacaoIngredientes,
  recomendacaoIngredientesDismissed,
} from './produtosOnboarding';

const TENANT = 'tenant-test-123';

describe('produtosOnboarding', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('exibe recomendação sem ingredientes e sem dismiss', () => {
    expect(deveExibirRecomendacaoIngredientes(TENANT, 0)).toBe(true);
  });

  it('não exibe quando há ingredientes', () => {
    expect(deveExibirRecomendacaoIngredientes(TENANT, 2)).toBe(false);
  });

  it('não exibe após dismiss', () => {
    dismissRecomendacaoIngredientes(TENANT);
    expect(recomendacaoIngredientesDismissed(TENANT)).toBe(true);
    expect(deveExibirRecomendacaoIngredientes(TENANT, 0)).toBe(false);
  });
});
