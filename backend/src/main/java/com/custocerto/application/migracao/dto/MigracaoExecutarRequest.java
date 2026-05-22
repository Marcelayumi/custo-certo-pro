package com.custocerto.application.migracao.dto;

import com.custocerto.domain.migracao.MigracaoEntidade;
import com.custocerto.domain.migracao.MigracaoModo;
import jakarta.validation.constraints.NotNull;

import java.util.List;

public record MigracaoExecutarRequest(
        @NotNull MigracaoModo modo,
        /** Obrigatório apenas para {@link MigracaoModo#EXECUTE}; vazio = nenhuma fase executada. */
        List<MigracaoEntidade> fases
) {
    public MigracaoExecutarRequest {
        if (fases == null) {
            fases = List.of();
        } else {
            fases = List.copyOf(fases);
        }
    }
}
