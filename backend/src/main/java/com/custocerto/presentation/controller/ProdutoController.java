package com.custocerto.presentation.controller;

import com.custocerto.application.dto.ProdutoCreateRequest;
import com.custocerto.application.dto.ProdutoPrecoCanalItemResponse;
import com.custocerto.application.dto.ProdutoPrecoCanalSalvarRequest;
import com.custocerto.application.dto.ProdutoPrecosCanalResponse;
import com.custocerto.application.dto.ProdutoResponse;
import com.custocerto.application.dto.ProdutoTaxasVendaReplaceRequest;
import com.custocerto.application.dto.ProdutoTaxasVendaResponse;
import com.custocerto.application.dto.ProdutoUpdateRequest;
import com.custocerto.application.service.ProdutoPrecoCanalService;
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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/produtos")
@Tag(name = "Produtos", description = "Itens de produção ou revenda (tenant MVP)")
public class ProdutoController {

    private final ProdutoService produtoService;
    private final ProdutoTaxasVendaService produtoTaxasVendaService;
    private final ProdutoPrecoCanalService produtoPrecoCanalService;
    private final com.custocerto.application.service.BulkExclusaoTemporariaService bulkExclusaoTemporariaService;

    public ProdutoController(
            ProdutoService produtoService,
            ProdutoTaxasVendaService produtoTaxasVendaService,
            ProdutoPrecoCanalService produtoPrecoCanalService,
            com.custocerto.application.service.BulkExclusaoTemporariaService bulkExclusaoTemporariaService
    ) {
        this.produtoService = produtoService;
        this.produtoTaxasVendaService = produtoTaxasVendaService;
        this.produtoPrecoCanalService = produtoPrecoCanalService;
        this.bulkExclusaoTemporariaService = bulkExclusaoTemporariaService;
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

    @GetMapping("/{id}/produtos-dependentes")
    @Operation(summary = "Listar produtos cuja ficha técnica usa este preparo")
    public ResponseEntity<List<UUID>> listarProdutosDependentesDePreparo(@PathVariable UUID id) {
        return ResponseEntity.ok(produtoService.listarProdutosDependentesDePreparo(id));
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

    @PostMapping("/exclusao-em-lote")
    @Operation(summary = "Exclusão em massa temporária (testes) — soft delete item a item")
    public ResponseEntity<com.custocerto.application.dto.BulkDeleteResponse> excluirEmLote(
            @Valid @RequestBody com.custocerto.application.dto.BulkDeleteRequest request
    ) {
        return ResponseEntity.ok(bulkExclusaoTemporariaService.excluirProdutos(request));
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

    @GetMapping("/{id}/precos-canal")
    @Operation(summary = "Listar preços por canal do produto")
    public ResponseEntity<ProdutoPrecosCanalResponse> listarPrecosCanal(
            @PathVariable UUID id,
            @RequestParam(required = false) BigDecimal precoBase
    ) {
        return ResponseEntity.ok(produtoPrecoCanalService.listarPorProduto(id, precoBase));
    }

    @PutMapping("/{id}/precos-canal/{canalVendaId}")
    @Operation(summary = "Salvar preço do produto para um canal")
    public ResponseEntity<ProdutoPrecoCanalItemResponse> salvarPrecoCanal(
            @PathVariable UUID id,
            @PathVariable UUID canalVendaId,
            @Valid @RequestBody ProdutoPrecoCanalSalvarRequest request
    ) {
        return ResponseEntity.ok(produtoPrecoCanalService.salvar(id, canalVendaId, request));
    }
}
