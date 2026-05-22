package com.custocerto.application.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.util.UUID;

public record FichaTecnicaItemRequest(
        @NotNull
        UUID insumoId,

        @NotNull
        @DecimalMin(value = "0", inclusive = false, message = "Quantidade deve ser maior que zero.")
        BigDecimal quantidade
) {
}
