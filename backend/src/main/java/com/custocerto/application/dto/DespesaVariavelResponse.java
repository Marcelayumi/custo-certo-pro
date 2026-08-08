package com.custocerto.application.dto;

import com.custocerto.domain.model.CategoriaDespesaVariavel;
import com.custocerto.domain.model.FormaPagamento;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

public record DespesaVariavelResponse(
        UUID id,
        String descricao,
        BigDecimal valor,
        FormaPagamento formaPagamento,
        LocalDate dataCompetencia,
        CategoriaDespesaVariavel categoria,
        LocalDate mesReferencia,
        Long version,
        OffsetDateTime criadoEm,
        OffsetDateTime atualizadoEm
) {
}
