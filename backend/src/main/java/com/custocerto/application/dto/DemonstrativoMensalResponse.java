package com.custocerto.application.dto;

import java.math.BigDecimal;
import java.util.List;

public record DemonstrativoMensalResponse(
        String mes,
        BigDecimal faturamentoTotal,
        int diasComFaturamento,
        BigDecimal ticketMedio,
        BigDecimal totalDespesasVariaveis,
        BigDecimal totalCustosFixosEfetivos,
        BigDecimal resultadoOperacional,
        BigDecimal margemOperacionalPercentual,
        BigDecimal pesoCustosFixosPercentual,
        BigDecimal pesoDespesasVariaveisPercentual,
        TotaisPorFormaPagamentoResponse totaisFaturamentoFormaPagamento,
        BigDecimal despesasCredito,
        BigDecimal despesasDebito,
        BigDecimal despesasPix,
        BigDecimal despesasDinheiro,
        int quantidadeLancamentosDespesas,
        int quantidadeLancamentosFaturamento,
        List<String> avisos
) {
}
