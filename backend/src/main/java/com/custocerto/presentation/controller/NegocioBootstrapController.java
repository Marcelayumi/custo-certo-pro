package com.custocerto.presentation.controller;

import com.custocerto.application.dto.NegocioBootstrapResponse;
import com.custocerto.application.service.NegocioBootstrapService;
import com.custocerto.config.security.AuthenticatedUserHolder;
import com.custocerto.exception.BusinessException;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Bootstrap explícito do negócio do usuário autenticado (garante configuração padrão).
 * O tenant vem do JWT — nunca do corpo da requisição.
 */
@RestController
@RequestMapping("/api/v1/negocios")
@Tag(name = "Negócio (MVP)", description = "Provisionamento do tenant por usuário autenticado")
public class NegocioBootstrapController {

    private final NegocioBootstrapService negocioBootstrapService;
    private final AuthenticatedUserHolder authenticatedUserHolder;

    public NegocioBootstrapController(
            NegocioBootstrapService negocioBootstrapService,
            AuthenticatedUserHolder authenticatedUserHolder
    ) {
        this.negocioBootstrapService = negocioBootstrapService;
        this.authenticatedUserHolder = authenticatedUserHolder;
    }

    @PostMapping("/bootstrap")
    @Operation(summary = "Garantir negócio e configuração inicial do usuário autenticado")
    public ResponseEntity<NegocioBootstrapResponse> bootstrap() {
        String ownerSubject = authenticatedUserHolder.getCurrentUser()
                .map(user -> user.userId().toString())
                .orElseThrow(() -> new BusinessException(
                        "NAO_AUTENTICADO",
                        "Usuário não autenticado.",
                        HttpStatus.UNAUTHORIZED
                ));

        NegocioBootstrapResponse response = negocioBootstrapService.bootstrapForOwnerSubject(ownerSubject);
        HttpStatus status = response.criado() ? HttpStatus.CREATED : HttpStatus.OK;
        return ResponseEntity.status(status).body(response);
    }
}
