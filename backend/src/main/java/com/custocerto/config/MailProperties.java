package com.custocerto.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "custocerto.mail")
public record MailProperties(
        boolean smtpEnabled,
        String from
) {
}
