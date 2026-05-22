package com.custocerto.application.migracao.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.math.BigDecimal;
import java.util.UUID;

public record SupabaseFichaTecnicaRow(
        UUID id,
        @JsonProperty("produto_id") UUID produtoId,
        @JsonProperty("custo_embalagem") BigDecimal custoEmbalagem,
        @JsonProperty("custo_total") BigDecimal custoTotal,
        @JsonProperty("tempo_producao") Integer tempoProducao,
        @JsonProperty("user_id") UUID userId
) {
}
