package com.custocerto.presentation.controller;

import com.custocerto.application.dto.BulkDeleteRequest;
import com.custocerto.application.dto.BulkDeleteResponse;
import com.custocerto.application.dto.FichaTecnicaListItemResponse;
import com.custocerto.application.service.BulkExclusaoTemporariaService;
import com.custocerto.application.service.FichaTecnicaListService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/fichas-tecnicas")
@Tag(name = "Fichas técnicas (listagem)", description = "Resumo bulk por negócio — migração frontend")
public class FichaTecnicaListController {

    private final FichaTecnicaListService fichaTecnicaListService;
    private final BulkExclusaoTemporariaService bulkExclusaoTemporariaService;

    public FichaTecnicaListController(
            FichaTecnicaListService fichaTecnicaListService,
            BulkExclusaoTemporariaService bulkExclusaoTemporariaService
    ) {
        this.fichaTecnicaListService = fichaTecnicaListService;
        this.bulkExclusaoTemporariaService = bulkExclusaoTemporariaService;
    }

    @GetMapping
    @Operation(summary = "Listar fichas técnicas do negócio (resumo por produto)")
    public ResponseEntity<List<FichaTecnicaListItemResponse>> listar() {
        return ResponseEntity.ok(fichaTecnicaListService.listar());
    }

    @PostMapping("/exclusao-em-lote")
    @Operation(summary = "Exclusão em massa temporária de fichas (testes) — não remove produtos")
    public ResponseEntity<BulkDeleteResponse> excluirEmLote(
            @Valid @RequestBody BulkDeleteRequest request
    ) {
        return ResponseEntity.ok(bulkExclusaoTemporariaService.excluirFichasTecnicas(request));
    }
}

