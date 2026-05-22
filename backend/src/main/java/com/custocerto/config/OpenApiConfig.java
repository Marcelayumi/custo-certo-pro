package com.custocerto.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Contact;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.info.License;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI custoCertoOpenAPI() {
        return new OpenAPI()
                .info(new Info()
                        .title("CustoCerto API")
                        .description("API REST do sistema de precificação e gestão de custos CustoCerto.")
                        .version("0.0.1")
                        .contact(new Contact().name("CustoCerto"))
                        .license(new License().name("Uso interno")));
    }
}
