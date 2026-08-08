package com.custocerto.application.dto;

import com.custocerto.domain.model.TipoCanalVenda;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

public record CanalVendaResponse(
        UUID id,
        TipoCanalVenda tipo,
        String nome,
        BigDecimal taxaPercentual,
        BigDecimal taxaFixa,
        boolean ativo,
        Long version,
        OffsetDateTime criadoEm,
        OffsetDateTime atualizadoEm
) {
}
