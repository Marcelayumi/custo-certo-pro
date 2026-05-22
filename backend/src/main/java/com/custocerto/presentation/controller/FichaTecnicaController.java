package com.custocerto.presentation.controller;

import com.custocerto.application.dto.FichaTecnicaResponse;
import com.custocerto.application.dto.FichaTecnicaUpsertRequest;
import com.custocerto.application.service.FichaTecnicaService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/produtos/{produtoId}/ficha-tecnica")
@Tag(name = "Ficha técnica", description = "Composição de insumos por produto de produção")
public class FichaTecnicaController {

    private final FichaTecnicaService fichaTecnicaService;

    public FichaTecnicaController(FichaTecnicaService fichaTecnicaService) {
        this.fichaTecnicaService = fichaTecnicaService;
    }

    @GetMapping
    @Operation(summary = "Obter ficha técnica atual do produto")
    public ResponseEntity<FichaTecnicaResponse> obter(@PathVariable UUID produtoId) {
        return ResponseEntity.ok(fichaTecnicaService.obter(produtoId));
    }

    @PutMapping
    @Operation(summary = "Criar ou substituir ficha técnica (nova revisão a cada salvamento)")
    public ResponseEntity<FichaTecnicaResponse> substituir(
            @PathVariable UUID produtoId,
            @Valid @RequestBody FichaTecnicaUpsertRequest request
    ) {
        return ResponseEntity.ok(fichaTecnicaService.substituir(produtoId, request));
    }

    @DeleteMapping
    @Operation(summary = "Remover ficha técnica e histórico de revisões (cascade)")
    public ResponseEntity<Void> excluir(@PathVariable UUID produtoId) {
        fichaTecnicaService.excluir(produtoId);
        return ResponseEntity.noContent().build();
    }
}
