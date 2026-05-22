package com.custocerto.application.service;

import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;

@Component
public class PrecoUnitarioInsumoCalculator {

    private static final int PRECO_UNITARIO_SCALE = 6;

    /**
     * {@code precoUnitarioCalculado = precoLote / quantidadeLote}, arredondamento HALF_UP com 6 casas.
     */
    public BigDecimal calcular(BigDecimal precoLote, BigDecimal quantidadeLote) {
        return precoLote.divide(quantidadeLote, PRECO_UNITARIO_SCALE, RoundingMode.HALF_UP);
    }
}
