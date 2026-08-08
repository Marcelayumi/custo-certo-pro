package com.custocerto.presentation.controller;

import com.custocerto.application.dto.CanalVendaCreateRequest;
import com.custocerto.application.dto.CanalVendaResponse;
import com.custocerto.application.dto.CanalVendaUpdateRequest;
import com.custocerto.application.service.CanalVendaService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/canais-venda")
@Tag(name = "Canais de venda", description = "Canais de venda com taxas para precificação por canal.")
public class CanalVendaController {

    private final CanalVendaService canalVendaService;

    public CanalVendaController(CanalVendaService canalVendaService) {
        this.canalVendaService = canalVendaService;
    }

    @GetMapping
    @Operation(summary = "Listar canais de venda (cria padrões na primeira consulta)")
    public ResponseEntity<List<CanalVendaResponse>> listar() {
        return ResponseEntity.ok(canalVendaService.listarGarantindoPadroes());
    }

    @PostMapping
    @Operation(summary = "Criar canal de venda")
    public ResponseEntity<CanalVendaResponse> criar(@Valid @RequestBody CanalVendaCreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(canalVendaService.criar(request));
    }

    @PutMapping("/{id}")
    @Operation(summary = "Atualizar canal de venda")
    public ResponseEntity<CanalVendaResponse> atualizar(
            @PathVariable UUID id,
            @Valid @RequestBody CanalVendaUpdateRequest request
    ) {
        return ResponseEntity.ok(canalVendaService.atualizar(id, request));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Excluir canal (soft delete)")
    public ResponseEntity<Void> excluir(@PathVariable UUID id) {
        canalVendaService.excluir(id);
        return ResponseEntity.noContent().build();
    }
}
