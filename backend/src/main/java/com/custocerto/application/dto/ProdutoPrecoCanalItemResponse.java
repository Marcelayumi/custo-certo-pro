package com.custocerto.application.dto;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

public record ProdutoPrecoCanalItemResponse(
        CanalVendaResponse canal,
        BigDecimal precoBaseReferencia,
        BigDecimal precoSugerido,
        BigDecimal precoSalvo,
        OffsetDateTime ultimoReajusteEm,
        Long version
) {
}
