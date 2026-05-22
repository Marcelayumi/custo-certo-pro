package com.custocerto.application.dto;

import com.custocerto.domain.model.TipoInsumo;
import com.custocerto.domain.model.UnidadeMedida;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record InsumoUpdateRequest(
        @Size(max = 300)
        String nome,

        @NotNull
        TipoInsumo tipo,

        @NotNull
        UnidadeMedida unidadeMedida,

        @NotNull
        @DecimalMin(value = "0", inclusive = true)
        BigDecimal precoLote,

        @NotNull
        BigDecimal quantidadeLote,

        @NotNull
        Boolean ativo,

        Long version
) {
}
