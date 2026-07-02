package com.custocerto.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;

@ConfigurationProperties(prefix = "custocerto.password-reset")
public record PasswordResetProperties(
        Duration tokenExpiration
) {
}
