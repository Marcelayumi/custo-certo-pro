package com.custocerto.application.migracao.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.math.BigDecimal;
import java.util.UUID;

public record SupabaseItemFichaRow(
        UUID id,
        @JsonProperty("ficha_tecnica_id") UUID fichaTecnicaId,
        @JsonProperty("ingrediente_id") UUID ingredienteId,
        BigDecimal quantidade,
        @JsonProperty("custo_total") BigDecimal custoTotal,
        @JsonProperty("user_id") UUID userId
) {
}
