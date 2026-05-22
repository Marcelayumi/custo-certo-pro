package com.custocerto.application.migracao.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.math.BigDecimal;
import java.util.UUID;

public record SupabaseIngredienteRow(
        UUID id,
        String nome,
        @JsonProperty("unidade_base") String unidadeBase,
        @JsonProperty("custo_embalagem") BigDecimal custoEmbalagem,
        @JsonProperty("quantidade_embalagem") BigDecimal quantidadeEmbalagem,
        @JsonProperty("custo_unitario") BigDecimal custoUnitario,
        @JsonProperty("user_id") UUID userId
) {
}
