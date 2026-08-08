package com.custocerto.application.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class PrecoCanalCalculatorTest {

    private PrecoCanalCalculator calculator;

    @BeforeEach
    void setUp() {
        calculator = new PrecoCanalCalculator();
    }

    @Test
    void calcularPrecoSugerido_exemploDocumentado() {
        BigDecimal resultado = calculator.calcularPrecoSugerido(
                new BigDecimal("26.00"),
                new BigDecimal("18"),
                new BigDecimal("1.50")
        );
        assertEquals(0, resultado.compareTo(new BigDecimal("33.5366")));
    }

    @Test
    void calcularPrecoSugerido_semTaxas_retornaPrecoBase() {
        BigDecimal resultado = calculator.calcularPrecoSugerido(
                new BigDecimal("26.00"),
                BigDecimal.ZERO,
                BigDecimal.ZERO
        );
        assertEquals(0, resultado.compareTo(new BigDecimal("26.0000")));
    }

    @Test
    void calcularPrecoSugerido_taxaPercentual100_rejeita() {
        assertThrows(Exception.class, () -> calculator.calcularPrecoSugerido(
                new BigDecimal("26.00"),
                new BigDecimal("100"),
                BigDecimal.ZERO
        ));
    }

    @Test
    void validarTaxaPercentual_negativa_rejeita() {
        assertThrows(Exception.class, () -> calculator.validarTaxaPercentual(new BigDecimal("-1")));
    }
}
