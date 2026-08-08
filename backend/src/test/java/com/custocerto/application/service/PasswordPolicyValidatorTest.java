package com.custocerto.application.service;

import com.custocerto.exception.BusinessException;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

class PasswordPolicyValidatorTest {

    @Test
    void rejeita_somente_numeros() {
        assertThrows(BusinessException.class, () -> PasswordPolicyValidator.assertValid("12345678"));
    }

    @Test
    void rejeita_somente_minusculas() {
        assertThrows(BusinessException.class, () -> PasswordPolicyValidator.assertValid("abcdefgh"));
    }

    @Test
    void rejeita_sem_minuscula() {
        assertThrows(BusinessException.class, () -> PasswordPolicyValidator.assertValid("ABCDEFGH1!"));
    }

    @Test
    void rejeita_sem_numero() {
        assertThrows(BusinessException.class, () -> PasswordPolicyValidator.assertValid("Abcdefgh!"));
    }

    @Test
    void rejeita_sem_especial() {
        assertThrows(BusinessException.class, () -> PasswordPolicyValidator.assertValid("Abcdefgh1"));
    }

    @Test
    void aceita_senha_valida() {
        assertDoesNotThrow(() -> PasswordPolicyValidator.assertValid("Abcdef1!"));
    }
}
