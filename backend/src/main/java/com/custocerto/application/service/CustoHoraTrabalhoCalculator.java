package com.custocerto.application.service;

import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;

@Component
public class CustoHoraTrabalhoCalculator {

    private static final int SCALE = 4;

    public BigDecimal calcular(BigDecimal salarioProducao, short diasProducaoMes, BigDecimal horasProducaoDia) {
        BigDecimal horasMensais = horasProducaoDia.multiply(BigDecimal.valueOf(diasProducaoMes));
        if (horasMensais.compareTo(BigDecimal.ZERO) <= 0) {
            return BigDecimal.ZERO.setScale(SCALE, RoundingMode.HALF_UP);
        }
        return salarioProducao.divide(horasMensais, SCALE, RoundingMode.HALF_UP);
    }
}
