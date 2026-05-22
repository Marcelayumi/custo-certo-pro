package com.custocerto.presentation.controller;

import com.custocerto.application.dto.DemonstrativoMensalResponse;
import com.custocerto.application.service.RelatorioMensalService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/relatorios")
@Tag(name = "Relatórios", description = "Demonstrativos financeiros mensais")
public class RelatorioMensalController {

    private final RelatorioMensalService relatorioMensalService;

    public RelatorioMensalController(RelatorioMensalService relatorioMensalService) {
        this.relatorioMensalService = relatorioMensalService;
    }

    @GetMapping("/mensais/{mes}")
    @Operation(summary = "Demonstrativo financeiro do mês (yyyy-MM)")
    public ResponseEntity<DemonstrativoMensalResponse> demonstrativoMensal(
            @PathVariable String mes
    ) {
        return ResponseEntity.ok(relatorioMensalService.demonstrativoMensal(mes));
    }
}
