package com.custocerto.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;

@ConfigurationProperties(prefix = "custocerto.jwt")
public record JwtProperties(
        String secret,
        String issuer,
        Duration accessTokenExpiration
) {
}
