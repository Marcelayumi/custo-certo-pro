package com.custocerto.application.dto;

import com.custocerto.domain.model.TipoCanalVenda;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record CanalVendaCreateRequest(
        @NotNull
        TipoCanalVenda tipo,

        @Size(max = 200)
        String nome,

        BigDecimal taxaPercentual,

        BigDecimal taxaFixa,

        Boolean ativo
) {
}
