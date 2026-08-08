package com.custocerto.application.dto;

import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record ProdutoPrecoCanalSalvarRequest(
        @NotNull
        BigDecimal precoBase,

        BigDecimal precoPersonalizado,

        Long version
) {
}
