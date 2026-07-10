package com.custocerto.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

@Configuration
@EnableConfigurationProperties(CorsProperties.class)
public class CorsConfig {

    private static final Logger log = LoggerFactory.getLogger(CorsConfig.class);

    /** Usadas apenas quando nenhuma origem é configurada por ambiente (desenvolvimento). */
    private static final List<String> DEV_ALLOWED_ORIGINS = List.of(
            "http://localhost:5173",
            "http://127.0.0.1:5173",
            "http://localhost:8080",
            "http://127.0.0.1:8080",
            "http://localhost:8081",
            "http://127.0.0.1:8081",
            "http://localhost:8082",
            "http://127.0.0.1:8082"
    );

    private final CorsProperties corsProperties;

    public CorsConfig(CorsProperties corsProperties) {
        this.corsProperties = corsProperties;
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", corsConfiguration(resolveAllowedOrigins()));
        return source;
    }

    private List<String> resolveAllowedOrigins() {
        List<String> configured = corsProperties.allowedOrigins();
        List<String> origins = configured == null ? List.of()
                : configured.stream()
                        .filter(o -> o != null && !o.isBlank())
                        .map(String::trim)
                        .toList();

        if (origins.isEmpty()) {
            log.warn("CORS: nenhuma origem configurada (CUSTOCERTO_CORS_ALLOWED_ORIGINS). "
                    + "Usando origens localhost de desenvolvimento.");
            return DEV_ALLOWED_ORIGINS;
        }

        if (origins.contains("*")) {
            throw new IllegalStateException(
                    "CORS: origem curinga '*' não é permitida. "
                            + "Defina origens explícitas em CUSTOCERTO_CORS_ALLOWED_ORIGINS.");
        }

        log.info("CORS: {} origem(ns) permitida(s) via configuração.", origins.size());
        return origins;
    }

    private static CorsConfiguration corsConfiguration(List<String> allowedOrigins) {
        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOrigins(allowedOrigins);
        configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        configuration.setAllowedHeaders(List.of("*"));
        configuration.setAllowCredentials(false);
        return configuration;
    }
}
