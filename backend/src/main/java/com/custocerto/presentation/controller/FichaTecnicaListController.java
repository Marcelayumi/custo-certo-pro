package com.custocerto.presentation.controller;

import com.custocerto.application.dto.FichaTecnicaListItemResponse;
import com.custocerto.application.service.FichaTecnicaListService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/fichas-tecnicas")
@Tag(name = "Fichas técnicas (listagem)", description = "Resumo bulk por negócio — migração frontend")
public class FichaTecnicaListController {

    private final FichaTecnicaListService fichaTecnicaListService;

    public FichaTecnicaListController(FichaTecnicaListService fichaTecnicaListService) {
        this.fichaTecnicaListService = fichaTecnicaListService;
    }

    @GetMapping
    @Operation(summary = "Listar fichas técnicas do negócio (resumo por produto)")
    public ResponseEntity<List<FichaTecnicaListItemResponse>> listar() {
        return ResponseEntity.ok(fichaTecnicaListService.listar());
    }
}
