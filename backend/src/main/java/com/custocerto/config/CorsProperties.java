package com.custocerto.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.List;

/**
 * Origens permitidas para CORS.
 * Configure via {@code CUSTOCERTO_CORS_ALLOWED_ORIGINS} (lista separada por vírgula).
 * Ex.: https://app.custocerto.com.br,https://admin.custocerto.com.br
 * Vazio em dev → usa origens localhost automaticamente (ver {@link CorsConfig}).
 */
@ConfigurationProperties(prefix = "custocerto.cors")
public record CorsProperties(
        List<String> allowedOrigins
) {
}
