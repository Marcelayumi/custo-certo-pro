package com.custocerto.application.dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.UUID;

/** Request temporário para exclusão em massa (testes da Central de Importação). */
public record BulkDeleteRequest(
        @NotNull
        @NotEmpty
        @Size(max = 500)
        List<@NotNull UUID> ids
) {
}

