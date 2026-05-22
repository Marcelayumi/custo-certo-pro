package com.custocerto.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Identificação temporária do tenant para desenvolvimento/MVP.
 * Será substituída por resolução via JWT (subject) em versão futura.
 */
@ConfigurationProperties(prefix = "custocerto.mvp")
public record MvpTenantProperties(
        String ownerSubject,
        String negocioNome
) {
}
