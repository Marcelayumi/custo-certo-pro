package com.custocerto;



import org.junit.jupiter.api.Test;

import org.springframework.boot.test.context.SpringBootTest;

import org.springframework.boot.test.context.TestConfiguration;

import org.springframework.context.annotation.Bean;

import org.springframework.context.annotation.Import;

import org.springframework.context.annotation.Primary;

import org.springframework.security.oauth2.jwt.Jwt;

import org.springframework.security.oauth2.jwt.JwtDecoder;

import org.springframework.test.context.DynamicPropertyRegistry;

import org.springframework.test.context.DynamicPropertySource;

import org.testcontainers.containers.PostgreSQLContainer;

import org.testcontainers.junit.jupiter.Container;

import org.testcontainers.junit.jupiter.Testcontainers;



import java.time.Instant;

import java.util.UUID;



@SpringBootTest

@Testcontainers(disabledWithoutDocker = true)

@Import(CustoCertoApplicationIT.JwtTestConfig.class)

class CustoCertoApplicationIT {



    @Container

    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine")

            .withDatabaseName("custocerto")

            .withUsername("custocerto")

            .withPassword("custocerto");



    @DynamicPropertySource

    static void registerDatasource(DynamicPropertyRegistry registry) {

        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);

        registry.add("spring.datasource.username", POSTGRES::getUsername);

        registry.add("spring.datasource.password", POSTGRES::getPassword);

        registry.add("custocerto.jwt.secret", () -> "test-secret-nao-usar-em-producao-min-32-chars");

    }



    @Test

    void contextLoads() {

        // sobe o contexto Spring, Flyway e JPA contra PostgreSQL efêmero

    }



    @TestConfiguration

    static class JwtTestConfig {



        @Bean

        @Primary

        JwtDecoder jwtDecoder() {

            UUID userId = UUID.fromString("00000000-0000-0000-0000-000000000001");

            UUID negocioId = UUID.fromString("00000000-0000-0000-0000-000000000002");

            return token -> Jwt.withTokenValue(token)

                    .header("alg", "none")

                    .subject(userId.toString())

                    .claim("email", "test@custocerto.local")

                    .claim("negocio_id", negocioId.toString())

                    .issuer("custo-certo-api")

                    .issuedAt(Instant.now())

                    .expiresAt(Instant.now().plusSeconds(3600))

                    .build();

        }

    }

}


