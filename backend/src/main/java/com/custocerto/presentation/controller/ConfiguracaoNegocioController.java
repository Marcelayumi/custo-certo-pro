package com.custocerto.presentation.controller;

import com.custocerto.application.dto.ConfiguracaoNegocioResponse;
import com.custocerto.application.dto.ConfiguracaoNegocioUpdateRequest;
import com.custocerto.application.service.ConfiguracaoNegocioService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/configuracao-negocio")
@Tag(name = "Configuração do negócio", description = "Parâmetros de jornada, meta e volume (tenant MVP temporário)")
public class ConfiguracaoNegocioController {

    private final ConfiguracaoNegocioService configuracaoNegocioService;

    public ConfiguracaoNegocioController(ConfiguracaoNegocioService configuracaoNegocioService) {
        this.configuracaoNegocioService = configuracaoNegocioService;
    }

    @GetMapping
    @Operation(summary = "Obter configuração do negócio MVP")
    public ResponseEntity<ConfiguracaoNegocioResponse> obter() {
        return ResponseEntity.ok(configuracaoNegocioService.obterConfiguracaoMvp());
    }

    @PutMapping
    @Operation(summary = "Atualizar configuração do negócio MVP")
    public ResponseEntity<ConfiguracaoNegocioResponse> atualizar(
            @Valid @RequestBody ConfiguracaoNegocioUpdateRequest request
    ) {
        return ResponseEntity.ok(configuracaoNegocioService.atualizarConfiguracaoMvp(request));
    }
}
