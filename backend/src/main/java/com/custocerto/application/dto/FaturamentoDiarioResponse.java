package com.custocerto.application.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

public record FaturamentoDiarioResponse(
        UUID id,
        LocalDate data,
        BigDecimal valorTotal,
        boolean detalharPagamento,
        BigDecimal valorCredito,
        BigDecimal valorDebito,
        BigDecimal valorPix,
        BigDecimal valorDinheiro,
        Long version,
        OffsetDateTime criadoEm,
        OffsetDateTime atualizadoEm
) {
}
