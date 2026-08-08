import { describe, expect, it, beforeEach } from 'vitest';
import {
  deveExibirModalBaseProducao,
  dismissModalBaseProducao,
  modalBaseProducaoDismissed,
} from './modalBaseProducao';

const TENANT = 'tenant-test-modal-base';

describe('modalBaseProducao', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('exibe modal por padrão', () => {
    expect(deveExibirModalBaseProducao(TENANT)).toBe(true);
    expect(modalBaseProducaoDismissed(TENANT)).toBe(false);
  });

  it('não exibe após dismiss', () => {
    dismissModalBaseProducao(TENANT);
    expect(modalBaseProducaoDismissed(TENANT)).toBe(true);
    expect(deveExibirModalBaseProducao(TENANT)).toBe(false);
  });
});
