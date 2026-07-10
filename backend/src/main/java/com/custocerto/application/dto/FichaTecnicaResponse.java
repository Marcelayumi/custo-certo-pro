package com.custocerto.application.dto;

import com.custocerto.domain.model.TipoInsumo;
import com.custocerto.domain.model.TipoItemComposicao;
import com.custocerto.domain.model.UnidadeMedida;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public record FichaTecnicaResponse(
        UUID produtoId,
        int revisaoAtual,
        BigDecimal custoTotalMateriais,
        BigDecimal custoUnitarioProducao,
        List<Item> itens,
        OffsetDateTime atualizadoEm
) {
    public record Item(
            TipoItemComposicao tipoItem,
            UUID insumoId,
            UUID preparoProdutoId,
            String nome,
            TipoInsumo tipoInsumo,
            UnidadeMedida unidadeMedida,
            BigDecimal quantidade,
            BigDecimal custoLinha,
            int ordem
    ) {
    }
}
