package com.custocerto.config.security;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;

import java.util.Optional;
import java.util.UUID;

@Component
public class AuthenticatedUserHolder {

    public Optional<AuthenticatedUser> getCurrentUser() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (!(authentication instanceof JwtAuthenticationToken jwtAuth)) {
            return Optional.empty();
        }

        Jwt jwt = jwtAuth.getToken();
        String sub = jwt.getSubject();
        String email = jwt.getClaimAsString("email");
        String negocioIdRaw = jwt.getClaimAsString("negocio_id");

        if (sub == null || sub.isBlank() || email == null || email.isBlank() || negocioIdRaw == null || negocioIdRaw.isBlank()) {
            return Optional.empty();
        }

        try {
            return Optional.of(new AuthenticatedUser(
                    UUID.fromString(sub),
                    email,
                    UUID.fromString(negocioIdRaw)
            ));
        } catch (IllegalArgumentException ex) {
            return Optional.empty();
        }
    }

    /** Compatibilidade: {@code sub} do JWT (= {@code usuario_app.id}). */
    public Optional<String> getCurrentSubject() {
        return getCurrentUser().map(user -> user.userId().toString());
    }
}
