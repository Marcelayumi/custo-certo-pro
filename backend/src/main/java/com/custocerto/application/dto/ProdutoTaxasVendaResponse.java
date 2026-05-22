package com.custocerto.application.dto;

import com.custocerto.domain.model.TipoTaxaVenda;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

public record ProdutoTaxasVendaResponse(
        UUID produtoId,
        List<Item> taxas
) {
    public record Item(
            UUID taxaVendaId,
            String nome,
            TipoTaxaVenda tipo,
            BigDecimal valor,
            boolean ativa
    ) {
    }
}
