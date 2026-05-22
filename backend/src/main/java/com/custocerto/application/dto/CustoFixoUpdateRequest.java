package com.custocerto.application.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record CustoFixoUpdateRequest(
        @Size(max = 200)
        String nome,

        @NotNull
        @DecimalMin(value = "0", inclusive = true)
        BigDecimal valorMensal,

        @NotNull
        Boolean compartilhado,

        @NotNull
        BigDecimal percentualNegocio,

        @NotNull
        Boolean ativo,

        Long version
) {
}
