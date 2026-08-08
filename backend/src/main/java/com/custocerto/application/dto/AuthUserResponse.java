package com.custocerto.application.dto;

import java.util.UUID;

public record AuthUserResponse(
        UUID id,
        String email,
        String nome,
        UUID negocioId,
        String fotoUrl
) {
}
