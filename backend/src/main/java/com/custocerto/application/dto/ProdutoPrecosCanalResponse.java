package com.custocerto.application.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

public record ProdutoPrecosCanalResponse(
        UUID produtoId,
        BigDecimal precoBaseProduto,
        List<ProdutoPrecoCanalItemResponse> itens
) {
}
