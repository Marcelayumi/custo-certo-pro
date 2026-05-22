package com.custocerto.application.dto;

import java.util.UUID;

public record NegocioBootstrapResponse(
        UUID negocioId,
        String nome,
        String ownerSubject,
        boolean criado,
        String mensagem
) {
}
