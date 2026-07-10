package com.custocerto.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Configurações do tenant MVP.
 * O {@code owner-subject} do negócio vem do JWT Supabase ({@code sub}); {@code negocio-nome} é o nome padrão na criação automática.
 */
@ConfigurationProperties(prefix = "custocerto.mvp")
public record MvpTenantProperties(
        String negocioNome
) {
}
