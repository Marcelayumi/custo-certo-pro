import { describe, expect, it } from 'vitest';
import {
  getPasswordPolicyError,
  isPasswordPolicyMet,
  passwordsMatch,
} from './passwordPolicy';

describe('passwordPolicy', () => {
  it('rejeita 12345678', () => {
    expect(isPasswordPolicyMet('12345678')).toBe(false);
  });

  it('rejeita abcdefgh', () => {
    expect(isPasswordPolicyMet('abcdefgh')).toBe(false);
  });

  it('rejeita ABCDEFGH1! por ausência de minúscula', () => {
    expect(isPasswordPolicyMet('ABCDEFGH1!')).toBe(false);
    expect(getPasswordPolicyError('ABCDEFGH1!')).toMatch(/minúscula/i);
  });

  it('rejeita Abcdefgh! por ausência de número', () => {
    expect(isPasswordPolicyMet('Abcdefgh!')).toBe(false);
    expect(getPasswordPolicyError('Abcdefgh!')).toMatch(/número/i);
  });

  it('rejeita Abcdefgh1 por ausência de caractere especial', () => {
    expect(isPasswordPolicyMet('Abcdefgh1')).toBe(false);
    expect(getPasswordPolicyError('Abcdefgh1')).toMatch(/especial/i);
  });

  it('aceita Abcdef1!', () => {
    expect(isPasswordPolicyMet('Abcdef1!')).toBe(true);
    expect(getPasswordPolicyError('Abcdef1!')).toBeNull();
  });

  it('detecta confirmação diferente', () => {
    expect(passwordsMatch('Abcdef1!', 'Abcdef1?')).toBe(false);
    expect(passwordsMatch('Abcdef1!', 'Abcdef1!')).toBe(true);
  });
});
