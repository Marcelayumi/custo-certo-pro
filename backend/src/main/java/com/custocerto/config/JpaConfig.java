package com.custocerto.config;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;

@Configuration
@EnableConfigurationProperties({MvpTenantProperties.class, MigracaoProperties.class})
public class JpaConfig {
}
