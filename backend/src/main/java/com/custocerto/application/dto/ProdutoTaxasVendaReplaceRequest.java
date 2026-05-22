package com.custocerto.application.dto;

import jakarta.validation.constraints.NotNull;

import java.util.List;
import java.util.UUID;

public record ProdutoTaxasVendaReplaceRequest(
        @NotNull(message = "Lista de taxas é obrigatória (pode ser vazia).")
        List<@NotNull(message = "Identificador de taxa não pode ser nulo.") UUID> taxaVendaIds
) {
}
