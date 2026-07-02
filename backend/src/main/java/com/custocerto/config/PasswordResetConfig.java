package com.custocerto.config;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;

@Configuration
@EnableConfigurationProperties({
        AppProperties.class,
        PasswordResetProperties.class,
        MailProperties.class
})
public class PasswordResetConfig {
}
