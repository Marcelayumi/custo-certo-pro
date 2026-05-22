package com.custocerto.presentation.controller;

import com.custocerto.application.dto.PrecificacaoSimulacaoResponse;
import com.custocerto.application.dto.PrecificacaoSimularRequest;
import com.custocerto.application.service.PricingSimulationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/precificacao")
@Tag(name = "Precificação", description = "Simulação de preço, custos e margem (somente leitura)")
public class PrecificacaoController {

    private final PricingSimulationService pricingSimulationService;

    public PrecificacaoController(PricingSimulationService pricingSimulationService) {
        this.pricingSimulationService = pricingSimulationService;
    }

    @PostMapping("/simular")
    @Operation(summary = "Simular precificação de um produto")
    public ResponseEntity<PrecificacaoSimulacaoResponse> simular(
            @Valid @RequestBody PrecificacaoSimularRequest request
    ) {
        return ResponseEntity.ok(pricingSimulationService.simular(request));
    }
}
