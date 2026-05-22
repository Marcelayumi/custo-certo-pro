package com.custocerto.application.dto;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

/**
 * Resumo de ficha técnica para listagem bulk (substitui query Supabase no frontend).
 */
public record FichaTecnicaListItemResponse(
        UUID produtoId,
        String produtoNome,
        int revisaoAtual,
        BigDecimal custoTotalMateriais,
        BigDecimal custoUnitarioProducao,
        long quantidadeItens,
        boolean possuiEmbalagem,
        OffsetDateTime atualizadoEm
) {
}
