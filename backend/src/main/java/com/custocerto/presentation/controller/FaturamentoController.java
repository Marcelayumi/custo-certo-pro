package com.custocerto.presentation.controller;

import com.custocerto.application.dto.FaturamentoDiarioResponse;
import com.custocerto.application.dto.FaturamentoDiarioUpsertRequest;
import com.custocerto.application.dto.FaturamentoMesResponse;
import com.custocerto.application.service.FaturamentoDiarioService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/v1/faturamento")
@Tag(name = "Faturamento", description = "Faturamento diário por negócio")
public class FaturamentoController {

    private final FaturamentoDiarioService faturamentoDiarioService;

    public FaturamentoController(FaturamentoDiarioService faturamentoDiarioService) {
        this.faturamentoDiarioService = faturamentoDiarioService;
    }

    @GetMapping("/diario")
    @Operation(summary = "Listar faturamento do mês (mês atual se mes omitido)")
    public ResponseEntity<FaturamentoMesResponse> listarMes(
            @RequestParam(required = false) String mes
    ) {
        return ResponseEntity.ok(faturamentoDiarioService.listarMes(mes));
    }

    @PutMapping("/diario/{data}")
    @Operation(summary = "Criar ou atualizar faturamento do dia (upsert)")
    public ResponseEntity<FaturamentoDiarioResponse> upsert(
            @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate data,
            @Valid @RequestBody FaturamentoDiarioUpsertRequest request
    ) {
        return ResponseEntity.status(HttpStatus.OK).body(faturamentoDiarioService.upsert(data, request));
    }

    @GetMapping("/diario/{data}")
    @Operation(summary = "Obter faturamento de um dia")
    public ResponseEntity<FaturamentoDiarioResponse> obter(
            @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate data
    ) {
        return ResponseEntity.ok(faturamentoDiarioService.obter(data));
    }

    @DeleteMapping("/diario/{data}")
    @Operation(summary = "Remover faturamento do dia")
    public ResponseEntity<Void> excluir(
            @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate data
    ) {
        faturamentoDiarioService.excluir(data);
        return ResponseEntity.noContent().build();
    }
}
