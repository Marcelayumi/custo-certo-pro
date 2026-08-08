package com.custocerto.application.dto;

import com.custocerto.domain.model.TipoLocalNegocio;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record ConfiguracaoNegocioUpdateRequest(
        @NotNull
        @DecimalMin(value = "0", inclusive = true)
        BigDecimal salarioProducao,

        @NotNull
        @DecimalMin(value = "0", inclusive = true)
        BigDecimal proLabore,

        @Min(1) @Max(31)
        short diasProducaoMes,

        @NotNull
        @DecimalMin(value = "0.01", inclusive = false)
        BigDecimal horasProducaoDia,

        @NotNull
        TipoLocalNegocio tipoLocal,

        @Min(1) @Max(31)
        short diasFuncionamentoMes,

        @NotNull
        @DecimalMin(value = "0", inclusive = true)
        BigDecimal metaFaturamentoMensal,

        @Min(1)
        int volumeVendasMensalEstimado,

        BigDecimal fatorPopular,
        BigDecimal fatorMedio,
        BigDecimal fatorPremium,

        Long version
) {
}
