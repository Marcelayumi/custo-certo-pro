package com.custocerto.application.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record MetaMensalUpsertRequest(
        @NotNull
        @DecimalMin(value = "0.0", inclusive = true)
        BigDecimal valorMeta,

        @NotNull
        @Min(1)
        @Max(31)
        Integer diasFuncionamento,

        Long version
) {
}
