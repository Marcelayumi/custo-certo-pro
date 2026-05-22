package com.custocerto.application.dto;

import com.custocerto.domain.model.TipoProduto;

import java.math.BigDecimal;
import java.util.UUID;

public record DashboardProdutoResumoResponse(
        UUID id,
        String nome,
        TipoProduto tipo,
        BigDecimal precoVenda,
        BigDecimal lucroLiquido,
        BigDecimal margemLiquidaPercentual
) {
}
