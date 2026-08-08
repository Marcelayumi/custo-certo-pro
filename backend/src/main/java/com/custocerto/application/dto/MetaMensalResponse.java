package com.custocerto.application.dto;

import java.math.BigDecimal;

public record MetaMensalResponse(
        String mes,
        BigDecimal valorMeta,
        int diasFuncionamento,
        boolean definida,
        Long version
) {
}
