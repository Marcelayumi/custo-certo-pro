package com.custocerto.application.dto;

import java.math.BigDecimal;
import java.util.List;

public record FaturamentoMesResponse(
        String mes,
        BigDecimal totalMensal,
        BigDecimal totalCredito,
        BigDecimal totalDebito,
        BigDecimal totalPix,
        BigDecimal totalDinheiro,
        List<FaturamentoDiarioResponse> dias
) {
}
