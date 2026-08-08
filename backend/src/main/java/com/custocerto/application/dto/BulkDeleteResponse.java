package com.custocerto.application.dto;

import java.util.List;
import java.util.UUID;

/** Resultado temporário de exclusão em massa (testes). */
public record BulkDeleteResponse(
        int totalSolicitados,
        int excluidos,
        int falhas,
        List<Item> itens
) {
    public record Item(
            UUID id,
            String nome,
            boolean excluido,
            String codigoErro,
            String mensagemErro
    ) {
    }
}

