package com.custocerto.application.dto;

import java.math.BigDecimal;

public record TotaisPorFormaPagamentoResponse(
        BigDecimal totalCredito,
        BigDecimal totalDebito,
        BigDecimal totalPix,
        BigDecimal totalDinheiro
) {
}
