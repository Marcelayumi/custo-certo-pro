package com.custocerto.application.dto;

import java.math.BigDecimal;
import java.util.UUID;

public record RateioCustoFixoItemResponse(
        UUID custoFixoId,
        String nome,
        BigDecimal valorMensal,
        boolean compartilhado,
        BigDecimal percentualNegocio,
        BigDecimal valorEfetivo
) {
}
