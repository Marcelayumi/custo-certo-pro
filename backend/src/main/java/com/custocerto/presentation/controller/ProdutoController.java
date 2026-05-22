package com.custocerto.presentation.controller;

import com.custocerto.application.dto.ProdutoCreateRequest;
import com.custocerto.application.dto.ProdutoResponse;
import com.custocerto.application.dto.ProdutoTaxasVendaReplaceRequest;
import com.custocerto.application.dto.ProdutoTaxasVendaResponse;
import com.custocerto.application.dto.ProdutoUpdateRequest;
import com.custocerto.application.service.ProdutoService;
import com.custocerto.application.service.ProdutoTaxasVendaService;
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
@RequestMapping("/api/v1/produtos")
@Tag(name = "Produtos", description = "Itens de produção ou revenda (tenant MVP)")
public class ProdutoController {

    private final ProdutoService produtoService;
    private final ProdutoTaxasVendaService produtoTaxasVendaService;

    public ProdutoController(ProdutoService produtoService, ProdutoTaxasVendaService produtoTaxasVendaService) {
        this.produtoService = produtoService;
        this.produtoTaxasVendaService = produtoTaxasVendaService;
    }

    @PostMapping
    @Operation(summary = "Criar produto")
    public ResponseEntity<ProdutoResponse> criar(@Valid @RequestBody ProdutoCreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(produtoService.criar(request));
    }

    @GetMapping
    @Operation(summary = "Listar produtos ativos (não excluídos)")
    public ResponseEntity<List<ProdutoResponse>> listar() {
        return ResponseEntity.ok(produtoService.listar());
    }

    @GetMapping("/{id}")
    @Operation(summary = "Obter produto por id")
    public ResponseEntity<ProdutoResponse> obter(@PathVariable UUID id) {
        return ResponseEntity.ok(produtoService.obterPorId(id));
    }

    @PutMapping("/{id}")
    @Operation(summary = "Atualizar produto")
    public ResponseEntity<ProdutoResponse> atualizar(
            @PathVariable UUID id,
            @Valid @RequestBody ProdutoUpdateRequest request
    ) {
        return ResponseEntity.ok(produtoService.atualizar(id, request));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Excluir produto (soft delete)")
    public ResponseEntity<Void> excluir(@PathVariable UUID id) {
        produtoService.excluir(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{id}/taxas-venda")
    @Operation(summary = "Listar taxas de venda vinculadas ao produto")
    public ResponseEntity<ProdutoTaxasVendaResponse> listarTaxasVenda(@PathVariable UUID id) {
        return ResponseEntity.ok(produtoTaxasVendaService.listarTaxasDoProduto(id));
    }

    @PutMapping("/{id}/taxas-venda")
    @Operation(summary = "Substituir taxas de venda do produto (idempotente; lista vazia remove todos os vínculos)")
    public ResponseEntity<ProdutoTaxasVendaResponse> substituirTaxasVenda(
            @PathVariable UUID id,
            @Valid @RequestBody ProdutoTaxasVendaReplaceRequest request
    ) {
        return ResponseEntity.ok(produtoTaxasVendaService.substituirTaxasDoProduto(id, request));
    }
}
