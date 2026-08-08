package com.custocerto.application.dto;

import com.custocerto.domain.model.CategoriaProduto;
import com.custocerto.domain.model.TipoProduto;
import com.custocerto.domain.model.UnidadeMedida;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

/**
 * {@code margemLucro} sem coluna no banco até migração futura (sempre null).
 */
public record ProdutoResponse(
        UUID id,
        String nome,
        TipoProduto tipo,
        BigDecimal precoVenda,
        BigDecimal custoCompra,
        BigDecimal margemLucro,
        BigDecimal rendimento,
        UnidadeMedida unidadeRendimento,
        int tempoProducaoMinutos,
        CategoriaProduto categoria,
        boolean ativo,
        boolean incluirCustoFixoPrecificacao,
        Long version,
        OffsetDateTime criadoEm,
        OffsetDateTime atualizadoEm
) {
}
