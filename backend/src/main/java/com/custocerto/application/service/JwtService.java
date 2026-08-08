package com.custocerto.application.service;

import com.custocerto.application.dto.AuthResponse;
import com.custocerto.application.dto.AuthUserResponse;
import com.custocerto.config.JwtProperties;
import com.custocerto.infrastructure.persistence.entity.UsuarioAppEntity;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.UUID;

@Service
public class JwtService {

    private final JwtEncoder jwtEncoder;
    private final JwtProperties jwtProperties;

    public JwtService(JwtEncoder jwtEncoder, JwtProperties jwtProperties) {
        this.jwtEncoder = jwtEncoder;
        this.jwtProperties = jwtProperties;
    }

    public AuthResponse buildAuthResponse(UsuarioAppEntity usuario) {
        Instant now = Instant.now();
        long expiresInSeconds = jwtProperties.accessTokenExpiration().toSeconds();
        Instant expiresAt = now.plusSeconds(expiresInSeconds);

        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(jwtProperties.issuer())
                .subject(usuario.getId().toString())
                .claim("email", usuario.getEmail())
                .claim("negocio_id", usuario.getNegocioId().toString())
                .issuedAt(now)
                .expiresAt(expiresAt)
                .build();

        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        String accessToken = jwtEncoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();

        return new AuthResponse(
                accessToken,
                "Bearer",
                expiresInSeconds,
                toUserResponse(usuario)
        );
    }

    public AuthUserResponse toUserResponse(UsuarioAppEntity usuario) {
        return new AuthUserResponse(
                usuario.getId(),
                usuario.getEmail(),
                usuario.getNome(),
                usuario.getNegocioId(),
                usuario.getFotoPerfil()
        );
    }

    public UUID parseUserId(String subject) {
        return UUID.fromString(subject);
    }
}
