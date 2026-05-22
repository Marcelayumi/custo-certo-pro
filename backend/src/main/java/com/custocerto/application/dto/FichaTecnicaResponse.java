package com.custocerto.application.dto;

import com.custocerto.domain.model.TipoInsumo;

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
            UUID insumoId,
            String insumoNome,
            TipoInsumo tipoInsumo,
            BigDecimal quantidade,
            BigDecimal custoLinha,
            int ordem
    ) {
    }
}
