package com.custocerto.application.service;

import com.custocerto.exception.BusinessException;
import org.springframework.http.HttpStatus;

import java.util.regex.Pattern;

/**
 * Política de senha para cadastro e redefinição.
 */
public final class PasswordPolicyValidator {

  private static final int MIN_LENGTH = 8;
  private static final int MAX_LENGTH = 100;
  private static final Pattern UPPERCASE = Pattern.compile(".*[A-Z].*");
  private static final Pattern LOWERCASE = Pattern.compile(".*[a-z].*");
  private static final Pattern DIGIT = Pattern.compile(".*\\d.*");
  private static final Pattern SPECIAL = Pattern.compile(".*[^A-Za-z0-9].*");

  private PasswordPolicyValidator() {
  }

  public static void assertValid(String senha) {
    if (senha == null || senha.isBlank()) {
      throw policyError("Informe uma senha.");
    }
    if (senha.length() < MIN_LENGTH || senha.length() > MAX_LENGTH) {
      throw policyError("A senha deve ter no mínimo 8 caracteres.");
    }
    if (!UPPERCASE.matcher(senha).matches()) {
      throw policyError("A senha deve conter pelo menos uma letra maiúscula.");
    }
    if (!LOWERCASE.matcher(senha).matches()) {
      throw policyError("A senha deve conter pelo menos uma letra minúscula.");
    }
    if (!DIGIT.matcher(senha).matches()) {
      throw policyError("A senha deve conter pelo menos um número.");
    }
    if (!SPECIAL.matcher(senha).matches()) {
      throw policyError("A senha deve conter pelo menos um caractere especial.");
    }
  }

  private static BusinessException policyError(String message) {
    return new BusinessException("SENHA_INVALIDA", message, HttpStatus.BAD_REQUEST);
  }
}
