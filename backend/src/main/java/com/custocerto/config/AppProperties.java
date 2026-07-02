package com.custocerto.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "custocerto.app")
public record AppProperties(
        String frontendBaseUrl
) {
}
