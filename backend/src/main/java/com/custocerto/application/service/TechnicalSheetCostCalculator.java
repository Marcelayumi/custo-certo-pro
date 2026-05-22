package com.custocerto.application.service;

import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

@Component
public class TechnicalSheetCostCalculator {

    public static final int CUSTO_LINHA_SCALE = 4;
    public static final int CUSTO_TOTAL_SCALE = 4;
    public static final int CUSTO_UNITARIO_PRODUCAO_SCALE = 4;

    /**
     * {@code precoUnitarioCalculado * quantidade}, HALF_UP com 4 casas (coluna custo_linha).
     */
    public BigDecimal custoLinha(BigDecimal precoUnitarioCalculado, BigDecimal quantidade) {
        return precoUnitarioCalculado
                .multiply(quantidade)
                .setScale(CUSTO_LINHA_SCALE, RoundingMode.HALF_UP);
    }

    public BigDecimal custoTotalMateriais(List<BigDecimal> custosLinha) {
        BigDecimal sum = custosLinha.stream().reduce(BigDecimal.ZERO, BigDecimal::add);
        return sum.setScale(CUSTO_TOTAL_SCALE, RoundingMode.HALF_UP);
    }

    /**
     * {@code custoTotalMateriais / rendimento} com 4 casas.
     */
    public BigDecimal custoUnitarioProducao(BigDecimal custoTotalMateriais, BigDecimal rendimentoProduto) {
        return custoTotalMateriais.divide(rendimentoProduto, CUSTO_UNITARIO_PRODUCAO_SCALE, RoundingMode.HALF_UP);
    }
}
