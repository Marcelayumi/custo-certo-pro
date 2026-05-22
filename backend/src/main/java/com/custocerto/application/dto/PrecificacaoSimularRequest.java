package com.custocerto.application.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.util.UUID;

public record PrecificacaoSimularRequest(
        @NotNull
        UUID produtoId,

        @DecimalMin(value = "0", inclusive = true)
        BigDecimal precoSimulado,

        @DecimalMin(value = "0", inclusive = true)
        BigDecimal lucroDesejadoReais,

        Boolean incluirCustoFixoMedio
) {
}
