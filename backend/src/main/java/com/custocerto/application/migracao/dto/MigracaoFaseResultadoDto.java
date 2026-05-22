package com.custocerto.application.migracao.dto;

import com.custocerto.domain.migracao.MigracaoEntidade;

import java.util.List;

public record MigracaoFaseResultadoDto(
        MigracaoEntidade fase,
        boolean executada,
        int inseridos,
        int ignorados,
        int mapeadosExistentes,
        int erros,
        List<String> logs
) {
}
