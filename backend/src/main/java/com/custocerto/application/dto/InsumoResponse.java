package com.custocerto.application.dto;

import com.custocerto.domain.model.TipoInsumo;
import com.custocerto.domain.model.UnidadeMedida;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

public record InsumoResponse(
        UUID id,
        String nome,
        TipoInsumo tipo,
        UnidadeMedida unidadeMedida,
        BigDecimal precoLote,
        BigDecimal quantidadeLote,
        BigDecimal precoUnitarioCalculado,
        boolean ativo,
        Long version,
        OffsetDateTime criadoEm,
        OffsetDateTime atualizadoEm
) {
}
