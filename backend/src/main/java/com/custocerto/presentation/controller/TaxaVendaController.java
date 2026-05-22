package com.custocerto.presentation.controller;

import com.custocerto.application.dto.TaxaVendaCreateRequest;
import com.custocerto.application.dto.TaxaVendaResponse;
import com.custocerto.application.dto.TaxaVendaUpdateRequest;
import com.custocerto.application.service.TaxaVendaService;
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
@RequestMapping("/api/v1/taxas-venda")
@Tag(name = "Taxas de venda", description = "Catálogo de taxas (cartão, marketplace, etc.); separado de despesas variáveis.")
public class TaxaVendaController {

    private final TaxaVendaService taxaVendaService;

    public TaxaVendaController(TaxaVendaService taxaVendaService) {
        this.taxaVendaService = taxaVendaService;
    }

    @PostMapping
    @Operation(summary = "Criar taxa de venda")
    public ResponseEntity<TaxaVendaResponse> criar(@Valid @RequestBody TaxaVendaCreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(taxaVendaService.criar(request));
    }

    @GetMapping
    @Operation(summary = "Listar taxas ativas (não excluídas)")
    public ResponseEntity<List<TaxaVendaResponse>> listar() {
        return ResponseEntity.ok(taxaVendaService.listar());
    }

    @GetMapping("/{id}")
    @Operation(summary = "Obter taxa por id")
    public ResponseEntity<TaxaVendaResponse> obter(@PathVariable UUID id) {
        return ResponseEntity.ok(taxaVendaService.obterPorId(id));
    }

    @PutMapping("/{id}")
    @Operation(summary = "Atualizar taxa de venda")
    public ResponseEntity<TaxaVendaResponse> atualizar(
            @PathVariable UUID id,
            @Valid @RequestBody TaxaVendaUpdateRequest request
    ) {
        return ResponseEntity.ok(taxaVendaService.atualizar(id, request));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Excluir taxa (soft delete)")
    public ResponseEntity<Void> excluir(@PathVariable UUID id) {
        taxaVendaService.excluir(id);
        return ResponseEntity.noContent().build();
    }
}
