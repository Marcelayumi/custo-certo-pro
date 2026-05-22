package com.custocerto.application.migracao.dto;

import com.custocerto.domain.migracao.MigracaoModo;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public record MigracaoRelatorioResponse(
        MigracaoModo modo,
        UUID negocioId,
        OffsetDateTime iniciadoEm,
        OffsetDateTime finalizadoEm,
        long duracaoMs,
        boolean supabaseDisponivel,
        String mensagemOrigem,
        MigracaoContadoresDto contadores,
        List<MigracaoInconsistenciaDto> inconsistencias,
        List<MigracaoFaseResultadoDto> fases,
        List<String> logsResumo,
        boolean prontoParaExecute,
        int totalBlockers
) {
}
