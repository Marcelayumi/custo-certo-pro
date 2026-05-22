package com.custocerto.presentation.controller;

import com.custocerto.application.dto.NegocioBootstrapResponse;
import com.custocerto.application.service.NegocioBootstrapService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Endpoint temporário para criar o negócio de desenvolvimento.
 * Será removido ou protegido quando autenticação/multi-tenant estiver ativo.
 */
@RestController
@RequestMapping("/api/v1/negocios")
@Tag(name = "Negócio (MVP)", description = "Bootstrap temporário do tenant de desenvolvimento")
public class NegocioBootstrapController {

    private final NegocioBootstrapService negocioBootstrapService;

    public NegocioBootstrapController(NegocioBootstrapService negocioBootstrapService) {
        this.negocioBootstrapService = negocioBootstrapService;
    }

    @PostMapping("/bootstrap")
    @Operation(summary = "Criar negócio MVP de teste e configuração padrão")
    public ResponseEntity<NegocioBootstrapResponse> bootstrap() {
        NegocioBootstrapResponse response = negocioBootstrapService.bootstrapMvpNegocio();
        HttpStatus status = response.criado() ? HttpStatus.CREATED : HttpStatus.OK;
        return ResponseEntity.status(status).body(response);
    }
}
