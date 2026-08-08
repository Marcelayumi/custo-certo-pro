package com.custocerto.application.dto;

import com.custocerto.domain.model.CategoriaProduto;
import com.custocerto.domain.model.TipoProduto;
import com.custocerto.domain.model.UnidadeMedida;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record ProdutoUpdateRequest(
        @Size(max = 300)
        String nome,

        @NotNull
        TipoProduto tipo,

        @NotNull
        @DecimalMin(value = "0", inclusive = true)
        BigDecimal precoVenda,

        BigDecimal custoCompra,

        /**
         * Reservado para precificação futura; ainda não há coluna no banco.
         */
        BigDecimal margemLucro,

        @NotNull
        @DecimalMin(value = "1", inclusive = true)
        BigDecimal rendimento,

        UnidadeMedida unidadeRendimento,

        @Min(0)
        @NotNull
        Integer tempoProducaoMinutos,

        CategoriaProduto categoria,

        @NotNull
        Boolean ativo,

        @NotNull
        Boolean incluirCustoFixoPrecificacao,

        Long version
) {
}
