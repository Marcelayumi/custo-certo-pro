package com.custocerto.application.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record CustoFixoCreateRequest(
        @Size(max = 200)
        String nome,

        @NotNull
        @DecimalMin(value = "0", inclusive = true)
        BigDecimal valorMensal,

        Boolean compartilhado,

        BigDecimal percentualNegocio,

        Boolean ativo
) {
}
