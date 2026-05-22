package com.custocerto.application.dto;

import com.custocerto.domain.model.TipoTaxaVenda;

import java.math.BigDecimal;
import java.util.UUID;

public record PrecificacaoTaxaResponse(
        UUID taxaVendaId,
        String nome,
        TipoTaxaVenda tipo,
        BigDecimal valor,
        BigDecimal valorCalculadoSobrePreco
) {
}
