package com.custocerto.application.dto;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

public record CustoFixoResponse(
        UUID id,
        String nome,
        BigDecimal valorMensal,
        boolean ativo,
        boolean compartilhado,
        BigDecimal percentualNegocio,
        Long version,
        OffsetDateTime criadoEm,
        OffsetDateTime atualizadoEm
) {
}
