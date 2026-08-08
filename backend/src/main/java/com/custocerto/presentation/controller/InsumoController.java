package com.custocerto.presentation.controller;

import com.custocerto.application.dto.BulkDeleteRequest;
import com.custocerto.application.dto.BulkDeleteResponse;
import com.custocerto.application.dto.InsumoCreateRequest;
import com.custocerto.application.dto.InsumoResponse;
import com.custocerto.application.dto.InsumoUpdateRequest;
import com.custocerto.application.service.BulkExclusaoTemporariaService;
import com.custocerto.application.service.InsumoService;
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
@RequestMapping("/api/v1/insumos")
@Tag(name = "Insumos", description = "Ingredientes e embalagens (tenant MVP)")
public class InsumoController {

    private final InsumoService insumoService;
    private final BulkExclusaoTemporariaService bulkExclusaoTemporariaService;

    public InsumoController(
            InsumoService insumoService,
            BulkExclusaoTemporariaService bulkExclusaoTemporariaService
    ) {
        this.insumoService = insumoService;
        this.bulkExclusaoTemporariaService = bulkExclusaoTemporariaService;
    }
    @PostMapping
    @Operation(summary = "Criar insumo")
    public ResponseEntity<InsumoResponse> criar(@Valid @RequestBody InsumoCreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(insumoService.criar(request));
    }

    @GetMapping
    @Operation(summary = "Listar insumos ativos (não excluídos)")
    public ResponseEntity<List<InsumoResponse>> listar() {
        return ResponseEntity.ok(insumoService.listar());
    }

    @GetMapping("/{id}")
    @Operation(summary = "Obter insumo por id")
    public ResponseEntity<InsumoResponse> obter(@PathVariable UUID id) {
        return ResponseEntity.ok(insumoService.obterPorId(id));
    }

    @GetMapping("/{id}/produtos-dependentes")
    @Operation(summary = "Listar produtos cuja ficha técnica depende deste insumo")
    public ResponseEntity<List<UUID>> listarProdutosDependentes(@PathVariable UUID id) {
        return ResponseEntity.ok(insumoService.listarProdutosDependentes(id));
    }

    @PutMapping("/{id}")
    @Operation(summary = "Atualizar insumo")
    public ResponseEntity<InsumoResponse> atualizar(
            @PathVariable UUID id,
            @Valid @RequestBody InsumoUpdateRequest request
    ) {
        return ResponseEntity.ok(insumoService.atualizar(id, request));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Excluir insumo (soft delete)")
    public ResponseEntity<Void> excluir(@PathVariable UUID id) {
        insumoService.excluir(id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/exclusao-em-lote")
    @Operation(summary = "Exclusão em massa temporária (testes) — soft delete item a item")
    public ResponseEntity<BulkDeleteResponse> excluirEmLote(
            @Valid @RequestBody BulkDeleteRequest request
    ) {
        return ResponseEntity.ok(bulkExclusaoTemporariaService.excluirInsumos(request));
    }
}
