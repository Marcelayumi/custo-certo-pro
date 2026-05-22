package com.custocerto.application.dto;

import com.custocerto.domain.model.TipoTaxaVenda;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record TaxaVendaUpdateRequest(
        @Size(max = 200)
        String nome,

        @NotNull
        TipoTaxaVenda tipo,

        @NotNull
        BigDecimal valor,

        @NotNull
        Boolean ativa,

        Long version
) {
}
