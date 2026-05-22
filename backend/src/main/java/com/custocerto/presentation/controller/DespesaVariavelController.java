package com.custocerto.presentation.controller;

import com.custocerto.application.dto.DespesaVariavelCreateRequest;
import com.custocerto.application.dto.DespesaVariavelResponse;
import com.custocerto.application.dto.DespesaVariavelUpdateRequest;
import com.custocerto.application.service.DespesaVariavelService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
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

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/despesas-variaveis")
@Tag(name = "Despesas variáveis", description = "Lançamentos operacionais (não são taxas de venda)")
public class DespesaVariavelController {

    private final DespesaVariavelService despesaVariavelService;

    public DespesaVariavelController(DespesaVariavelService despesaVariavelService) {
        this.despesaVariavelService = despesaVariavelService;
    }

    @PostMapping
    @Operation(summary = "Criar despesa variável")
    public ResponseEntity<DespesaVariavelResponse> criar(@Valid @RequestBody DespesaVariavelCreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(despesaVariavelService.criar(request));
    }

    @GetMapping
    @Operation(summary = "Listar despesas (mês atual se sem filtro; ou mes=yyyy-MM; ou dataInicio/dataFim)")
    public ResponseEntity<List<DespesaVariavelResponse>> listar(
            @RequestParam(required = false) String mes,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataInicio,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataFim
    ) {
        return ResponseEntity.ok(despesaVariavelService.listar(mes, dataInicio, dataFim));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Obter despesa por id")
    public ResponseEntity<DespesaVariavelResponse> obter(@PathVariable UUID id) {
        return ResponseEntity.ok(despesaVariavelService.obterPorId(id));
    }

    @PutMapping("/{id}")
    @Operation(summary = "Atualizar despesa variável")
    public ResponseEntity<DespesaVariavelResponse> atualizar(
            @PathVariable UUID id,
            @Valid @RequestBody DespesaVariavelUpdateRequest request
    ) {
        return ResponseEntity.ok(despesaVariavelService.atualizar(id, request));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Excluir despesa variável")
    public ResponseEntity<Void> excluir(@PathVariable UUID id) {
        despesaVariavelService.excluir(id);
        return ResponseEntity.noContent().build();
    }
}
