import { describe, expect, it, beforeEach } from 'vitest';
import {
  carregarPreferenciaAssistenteProLabore,
  houveMudancaImportanteAssistenteProLabore,
  salvarPreferenciaAssistenteProLabore,
} from './preferenciaAssistenteProLabore';

describe('preferenciaAssistenteProLabore', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('inicia recolhido por padrão', () => {
    expect(carregarPreferenciaAssistenteProLabore('tenant-a').recolhido).toBe(true);
  });

  it('persiste preferência de recolhido', () => {
    salvarPreferenciaAssistenteProLabore('tenant-a', {
      recolhido: true,
      snapshot: {
        proLabore: 2000,
        classificacao: 'sustentavel',
        resultado: 8000,
      },
    });
    expect(carregarPreferenciaAssistenteProLabore('tenant-a').recolhido).toBe(true);
    expect(carregarPreferenciaAssistenteProLabore('tenant-a').snapshot?.proLabore).toBe(2000);
  });

  it('detecta mudança de classificação e pró-labore', () => {
    const base = {
      proLabore: 2000,
      classificacao: 'sustentavel' as const,
      resultado: 8000,
    };
    expect(
      houveMudancaImportanteAssistenteProLabore(base, {
        ...base,
        classificacao: 'atencao',
      }),
    ).toBe(true);
    expect(
      houveMudancaImportanteAssistenteProLabore(base, {
        ...base,
        proLabore: 3500,
      }),
    ).toBe(true);
  });

  it('detecta variação significativa do resultado e ignora ruído', () => {
    const base = {
      proLabore: 2000,
      classificacao: 'sustentavel' as const,
      resultado: 8000,
    };
    expect(
      houveMudancaImportanteAssistenteProLabore(base, {
        ...base,
        resultado: 8100,
      }),
    ).toBe(false);
    expect(
      houveMudancaImportanteAssistenteProLabore(base, {
        ...base,
        resultado: 7000,
      }),
    ).toBe(true);
  });
});
