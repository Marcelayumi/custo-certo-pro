package com.custocerto.application.service;

import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;

@Component
public class LaborCostCalculator {

    private static final int CUSTO_MINUTO_SCALE = 6;
    public static final int CUSTO_MAO_OBRA_SCALE = 4;

    public BigDecimal custoMinutoTrabalho(BigDecimal custoHoraTrabalho) {
        return custoHoraTrabalho.divide(BigDecimal.valueOf(60), CUSTO_MINUTO_SCALE, RoundingMode.HALF_UP);
    }

    /**
     * {@code tempoProducaoMinutos * custoMinuto / rendimento} por unidade vendável.
     */
    public BigDecimal custoMaoDeObraPorUnidade(int tempoProducaoMinutos, BigDecimal custoHoraTrabalho, BigDecimal rendimento) {
        if (tempoProducaoMinutos <= 0) {
            return BigDecimal.ZERO.setScale(CUSTO_MAO_OBRA_SCALE, RoundingMode.HALF_UP);
        }
        BigDecimal custoMinuto = custoMinutoTrabalho(custoHoraTrabalho);
        BigDecimal custoTotalTempo = custoMinuto.multiply(BigDecimal.valueOf(tempoProducaoMinutos));
        return custoTotalTempo.divide(rendimento, CUSTO_MAO_OBRA_SCALE, RoundingMode.HALF_UP);
    }
}
