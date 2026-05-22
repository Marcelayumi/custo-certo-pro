package com.custocerto.application.dto;

import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record FaturamentoDiarioUpsertRequest(
        @NotNull
        BigDecimal valorTotal,

        Boolean detalharPagamento,

        BigDecimal valorCredito,

        BigDecimal valorDebito,

        BigDecimal valorPix,

        BigDecimal valorDinheiro,

        Long version
) {
}
