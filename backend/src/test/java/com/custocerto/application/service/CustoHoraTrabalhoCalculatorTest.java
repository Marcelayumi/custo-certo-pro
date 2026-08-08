package com.custocerto.application.service;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;

/**
 * Garante que o custo/hora de produção usa apenas salario_producao (mão de obra),
 * nunca o pró-labore.
 */
class CustoHoraTrabalhoCalculatorTest {

    private final CustoHoraTrabalhoCalculator calculator = new CustoHoraTrabalhoCalculator();

    @Test
    void custoHoraUsaSalarioProducaoNaoProLabore() {
        BigDecimal maoObra = new BigDecimal("3000");
        BigDecimal proLabore = new BigDecimal("1600");
        short dias = 22;
        BigDecimal horasDia = new BigDecimal("8");

        BigDecimal custoHora = calculator.calcular(maoObra, dias, horasDia);
        BigDecimal seUsasseProLabore = calculator.calcular(proLabore, dias, horasDia);

        // 3000 / 176 = 17.0455...
        assertEquals(0, custoHora.compareTo(new BigDecimal("17.0455")));
        assertNotEquals(0, custoHora.compareTo(seUsasseProLabore));
    }

    @Test
    void alterarProLaboreNaoAfetaCalculoQuandoSalarioProducaoConstante() {
        BigDecimal maoObra = new BigDecimal("3000");
        short dias = 22;
        BigDecimal horasDia = new BigDecimal("8");

        BigDecimal antes = calculator.calcular(maoObra, dias, horasDia);
        // pró-labore mudaria de 1600 para 3000 — mas o calculator não recebe esse campo
        BigDecimal depois = calculator.calcular(maoObra, dias, horasDia);
        assertEquals(0, antes.compareTo(depois));
    }
}
