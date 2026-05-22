package com.custocerto.application.dto;

import java.math.BigDecimal;
import java.util.List;

public record DashboardResponse(
        String mes,
        BigDecimal faturamentoTotal,
        BigDecimal resultadoOperacional,
        BigDecimal margemOperacionalPercentual,
        BigDecimal metaMensal,
        BigDecimal percentualMeta,
        BigDecimal faltaParaMeta,
        BigDecimal projecaoFaturamento,
        BigDecimal totalCustosFixosEfetivos,
        BigDecimal totalDespesasVariaveis,
        int quantidadeProdutos,
        int quantidadeProdutosEmRisco,
        BigDecimal margemMediaProdutos,
        List<DashboardProdutoResumoResponse> produtosMaisLucrativos,
        List<DashboardProdutoResumoResponse> produtosEmRisco,
        List<String> avisos
) {
}
