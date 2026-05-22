package com.custocerto.application.dto;

import java.math.BigDecimal;
import java.util.List;

public record RateioCustosFixosResponse(
        int volumeVendasMensalEstimado,
        BigDecimal totalBruto,
        BigDecimal totalEfetivo,
        BigDecimal custoFixoPorUnidade,
        List<RateioCustoFixoItemResponse> itens
) {
}
