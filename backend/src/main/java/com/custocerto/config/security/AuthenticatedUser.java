package com.custocerto.config.security;

import java.util.UUID;

/** Usuário autenticado extraído do JWT próprio do CustoCerto. */
public record AuthenticatedUser(
        UUID userId,
        String email,
        UUID negocioId
) {
}
