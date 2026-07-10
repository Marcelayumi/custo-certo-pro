package com.custocerto.application.dto;

import com.custocerto.domain.model.TipoItemComposicao;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.util.UUID;

public record FichaTecnicaItemRequest(
        TipoItemComposicao tipoItem,

        UUID insumoId,

        UUID preparoProdutoId,

        @NotNull
        @DecimalMin(value = "0", inclusive = false, message = "Quantidade deve ser maior que zero.")
        BigDecimal quantidade
) {
    public FichaTecnicaItemRequest {
        if (tipoItem == null) {
            tipoItem = TipoItemComposicao.INSUMO;
        }
    }
}
