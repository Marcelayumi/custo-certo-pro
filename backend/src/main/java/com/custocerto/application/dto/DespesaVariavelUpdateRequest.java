package com.custocerto.application.dto;

import com.custocerto.domain.model.CategoriaDespesaVariavel;
import com.custocerto.domain.model.FormaPagamento;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;

public record DespesaVariavelUpdateRequest(
        @Size(max = 500)
        String descricao,

        @NotNull
        @DecimalMin(value = "0", inclusive = false)
        BigDecimal valor,

        @NotNull
        FormaPagamento formaPagamento,

        @NotNull
        LocalDate dataCompetencia,

        @NotNull
        CategoriaDespesaVariavel categoria,

        Long version
) {
}
