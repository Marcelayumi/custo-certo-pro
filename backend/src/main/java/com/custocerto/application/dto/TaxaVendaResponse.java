package com.custocerto.application.dto;

import com.custocerto.domain.model.TipoTaxaVenda;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

public record TaxaVendaResponse(
        UUID id,
        String nome,
        TipoTaxaVenda tipo,
        BigDecimal valor,
        boolean ativa,
        Long version,
        OffsetDateTime criadoEm,
        OffsetDateTime atualizadoEm
) {
}
