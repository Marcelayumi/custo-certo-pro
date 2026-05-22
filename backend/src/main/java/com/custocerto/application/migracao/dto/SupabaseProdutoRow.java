package com.custocerto.application.migracao.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.math.BigDecimal;
import java.util.UUID;

public record SupabaseProdutoRow(
        UUID id,
        String nome,
        String tipo,
        @JsonProperty("preco_venda") BigDecimal precoVenda,
        @JsonProperty("custo_compra") BigDecimal custoCompra,
        Integer rendimento,
        @JsonProperty("tempo_producao") Integer tempoProducao,
        String categoria,
        @JsonProperty("user_id") UUID userId
) {
}
