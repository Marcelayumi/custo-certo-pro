export type PasswordRuleId =
  | 'minLength'
  | 'uppercase'
  | 'lowercase'
  | 'digit'
  | 'special';

export type PasswordRule = {
  id: PasswordRuleId;
  label: string;
  test: (senha: string) => boolean;
};

export const PASSWORD_RULES: PasswordRule[] = [
  { id: 'minLength', label: 'Mínimo de 8 caracteres', test: (s) => s.length >= 8 },
  { id: 'uppercase', label: 'Uma letra maiúscula', test: (s) => /[A-Z]/.test(s) },
  { id: 'lowercase', label: 'Uma letra minúscula', test: (s) => /[a-z]/.test(s) },
  { id: 'digit', label: 'Um número', test: (s) => /\d/.test(s) },
  { id: 'special', label: 'Um caractere especial', test: (s) => /[^A-Za-z0-9]/.test(s) },
];

export type PasswordRuleStatus = {
  id: PasswordRuleId;
  label: string;
  met: boolean;
};

export function evaluatePasswordPolicy(senha: string): PasswordRuleStatus[] {
  return PASSWORD_RULES.map((rule) => ({
    id: rule.id,
    label: rule.label,
    met: rule.test(senha),
  }));
}

export function isPasswordPolicyMet(senha: string): boolean {
  return PASSWORD_RULES.every((rule) => rule.test(senha));
}

/** Primeira regra não atendida — mensagem para bloqueio de envio. */
export function getPasswordPolicyError(senha: string): string | null {
  const pending = PASSWORD_RULES.find((rule) => !rule.test(senha));
  if (!pending) return null;
  return `A senha não atende ao requisito: ${pending.label.toLowerCase()}.`;
}

export function passwordsMatch(senha: string, confirmarSenha: string): boolean {
  return senha === confirmarSenha;
}
