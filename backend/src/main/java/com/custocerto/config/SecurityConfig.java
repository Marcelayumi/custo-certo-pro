package com.custocerto.config;



import org.springframework.context.annotation.Bean;

import org.springframework.context.annotation.Configuration;

import org.springframework.http.HttpMethod;

import org.springframework.security.config.Customizer;

import org.springframework.security.config.annotation.web.builders.HttpSecurity;

import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;

import org.springframework.security.config.http.SessionCreationPolicy;

import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import org.springframework.security.crypto.password.PasswordEncoder;

import org.springframework.security.web.SecurityFilterChain;



@Configuration

@EnableWebSecurity

public class SecurityConfig {



    @Bean

    public PasswordEncoder passwordEncoder() {

        return new BCryptPasswordEncoder();

    }



    @Bean

    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {

        http

                .csrf(csrf -> csrf.disable())

                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))

                .cors(Customizer.withDefaults())

                .authorizeHttpRequests(auth -> auth

                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()

                        .requestMatchers("/actuator/health").permitAll()

                        .requestMatchers(

                                "/api-docs",

                                "/api-docs/**",

                                "/swagger-ui.html",

                                "/swagger-ui/**",

                                "/v3/api-docs/**"

                        ).permitAll()

                        .requestMatchers(

                                "/api/v1/auth/register",

                                "/api/v1/auth/login",

                                "/api/v1/auth/forgot-password",

                                "/api/v1/auth/reset-password"

                        ).permitAll()

                        .requestMatchers("/api/v1/**").authenticated()

                        .anyRequest().permitAll()

                )

                .oauth2ResourceServer(oauth2 -> oauth2.jwt(Customizer.withDefaults()));



        return http.build();

    }

}


