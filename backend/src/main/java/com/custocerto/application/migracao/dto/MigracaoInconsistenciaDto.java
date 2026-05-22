package com.custocerto.application.migracao.dto;

import com.custocerto.domain.migracao.InconsistenciaSeveridade;
import com.custocerto.domain.migracao.MigracaoEntidade;

import java.util.Map;
import java.util.UUID;

public record MigracaoInconsistenciaDto(
        String codigo,
        InconsistenciaSeveridade severidade,
        MigracaoEntidade entidade,
        String mensagem,
        UUID supabaseId,
        UUID javaId,
        Map<String, Object> detalhes
) {
    public static MigracaoInconsistenciaDto of(
            String codigo,
            InconsistenciaSeveridade severidade,
            MigracaoEntidade entidade,
            String mensagem,
            UUID supabaseId,
            UUID javaId,
            Map<String, Object> detalhes
    ) {
        return new MigracaoInconsistenciaDto(
                codigo,
                severidade,
                entidade,
                mensagem,
                supabaseId,
                javaId,
                detalhes != null ? Map.copyOf(detalhes) : Map.of()
        );
    }
}
