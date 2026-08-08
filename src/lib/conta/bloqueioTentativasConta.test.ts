import { describe, expect, it, beforeEach, vi } from 'vitest';
import {
  BLOQUEIO_CONTA,
  limparTentativas,
  obterStatusBloqueio,
  registrarTentativaIncorreta,
} from '@/lib/conta/bloqueioTentativasConta';

describe('bloqueioTentativasConta', () => {
  const userId = 'user-teste';

  beforeEach(() => {
    localStorage.clear();
    vi.useRealTimers();
  });

  it('bloqueia após 3 tentativas incorretas de e-mail', () => {
    expect(obterStatusBloqueio(userId, 'email').bloqueado).toBe(false);

    registrarTentativaIncorreta(userId, 'email');
    registrarTentativaIncorreta(userId, 'email');
    const status = registrarTentativaIncorreta(userId, 'email');

    expect(status.bloqueado).toBe(true);
    if (status.bloqueado) {
      expect(status.mensagem).toContain('alterações de e-mail');
      expect(status.desbloqueioEm.getTime()).toBeGreaterThan(Date.now());
    }
  });

  it('limpa tentativas após sucesso', () => {
    registrarTentativaIncorreta(userId, 'email');
    limparTentativas(userId, 'email');
    const status = obterStatusBloqueio(userId, 'email');
    expect(status.bloqueado).toBe(false);
    expect(status.tentativas).toBe(0);
    expect(status.restantes).toBe(BLOQUEIO_CONTA.maxTentativas);
  });
});
