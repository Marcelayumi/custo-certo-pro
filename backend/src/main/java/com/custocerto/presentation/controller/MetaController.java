package com.custocerto.presentation.controller;

import com.custocerto.application.dto.MetaMensalResponse;
import com.custocerto.application.dto.MetaMensalUpsertRequest;
import com.custocerto.application.dto.MetaProgressoResponse;
import com.custocerto.application.service.MetasService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/metas")
@Tag(name = "Metas", description = "Acompanhamento de meta e projeção de faturamento")
public class MetaController {

    private final MetasService metasService;

    public MetaController(MetasService metasService) {
        this.metasService = metasService;
    }

    @GetMapping("/mensal")
    @Operation(summary = "Obtém a meta de faturamento do mês (0 se não definida)")
    public ResponseEntity<MetaMensalResponse> obterMetaMensal(
            @RequestParam(required = false) String mes
    ) {
        return ResponseEntity.ok(metasService.obterMetaMensal(mes));
    }

    @PutMapping("/mensal")
    @Operation(summary = "Define ou atualiza a meta de faturamento do mês informado")
    public ResponseEntity<MetaMensalResponse> salvarMetaMensal(
            @RequestParam(required = false) String mes,
            @Valid @RequestBody MetaMensalUpsertRequest request
    ) {
        return ResponseEntity.ok(metasService.salvarMetaMensal(mes, request));
    }

    @GetMapping("/progresso")
    @Operation(summary = "Progresso da meta de faturamento (mês atual se mes omitido)")
    public ResponseEntity<MetaProgressoResponse> progresso(
            @RequestParam(required = false) String mes
    ) {
        return ResponseEntity.ok(metasService.progresso(mes));
    }
}
