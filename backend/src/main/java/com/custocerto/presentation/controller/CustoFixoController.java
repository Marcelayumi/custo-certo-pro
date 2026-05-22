package com.custocerto.presentation.controller;

import com.custocerto.application.dto.CustoFixoCreateRequest;
import com.custocerto.application.dto.CustoFixoResponse;
import com.custocerto.application.dto.CustoFixoUpdateRequest;
import com.custocerto.application.dto.RateioCustosFixosResponse;
import com.custocerto.application.service.CustoFixoService;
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
@RequestMapping("/api/v1/custos-fixos")
@Tag(name = "Custos fixos", description = "Despesas fixas mensais e rateio por unidade vendida")
public class CustoFixoController {

    private final CustoFixoService custoFixoService;

    public CustoFixoController(CustoFixoService custoFixoService) {
        this.custoFixoService = custoFixoService;
    }

    @PostMapping
    @Operation(summary = "Criar custo fixo")
    public ResponseEntity<CustoFixoResponse> criar(@Valid @RequestBody CustoFixoCreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(custoFixoService.criar(request));
    }

    @GetMapping("/rateio")
    @Operation(summary = "Calcular rateio dos custos fixos ativos")
    public ResponseEntity<RateioCustosFixosResponse> rateio() {
        return ResponseEntity.ok(custoFixoService.calcularRateio());
    }

    @GetMapping
    @Operation(summary = "Listar custos fixos (não excluídos)")
    public ResponseEntity<List<CustoFixoResponse>> listar() {
        return ResponseEntity.ok(custoFixoService.listar());
    }

    @GetMapping("/{id}")
    @Operation(summary = "Obter custo fixo por id")
    public ResponseEntity<CustoFixoResponse> obter(@PathVariable UUID id) {
        return ResponseEntity.ok(custoFixoService.obterPorId(id));
    }

    @PutMapping("/{id}")
    @Operation(summary = "Atualizar custo fixo")
    public ResponseEntity<CustoFixoResponse> atualizar(
            @PathVariable UUID id,
            @Valid @RequestBody CustoFixoUpdateRequest request
    ) {
        return ResponseEntity.ok(custoFixoService.atualizar(id, request));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Excluir custo fixo (soft delete)")
    public ResponseEntity<Void> excluir(@PathVariable UUID id) {
        custoFixoService.excluir(id);
        return ResponseEntity.noContent().build();
    }
}
