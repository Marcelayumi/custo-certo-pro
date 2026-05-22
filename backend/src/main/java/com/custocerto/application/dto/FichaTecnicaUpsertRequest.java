package com.custocerto.application.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

import java.util.List;

public record FichaTecnicaUpsertRequest(
        @NotNull(message = "Lista de itens é obrigatória.")
        List<@NotNull @Valid FichaTecnicaItemRequest> itens
) {
}
