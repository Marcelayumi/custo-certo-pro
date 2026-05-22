package com.custocerto.presentation.controller;

import com.custocerto.application.migracao.MigracaoRelatorioService;
import com.custocerto.application.migracao.dto.MigracaoExecutarRequest;
import com.custocerto.application.migracao.dto.MigracaoRelatorioResponse;
import com.custocerto.config.MigracaoProperties;
import com.custocerto.domain.migracao.MigracaoModo;
import com.custocerto.exception.BusinessException;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Ferramentas de migração Supabase → PostgreSQL (admin/MVP).
 * Não altera o frontend nem o write path de fichas até Fase 3.
 */
@RestController
@RequestMapping("/api/v1/admin/migracao")
@Tag(name = "Migração (admin)", description = "Dry-run, validação e import controlado Supabase → Java")
public class MigracaoAdminController {

    private final MigracaoProperties migracaoProperties;
    private final MigracaoRelatorioService migracaoRelatorioService;

    public MigracaoAdminController(
            MigracaoProperties migracaoProperties,
            MigracaoRelatorioService migracaoRelatorioService
    ) {
        this.migracaoProperties = migracaoProperties;
        this.migracaoRelatorioService = migracaoRelatorioService;
    }

    @PostMapping("/dry-run")
    @Operation(summary = "Auditoria + plano de migração sem gravar")
    public ResponseEntity<MigracaoRelatorioResponse> dryRun() {
        garantirHabilitado();
        return ResponseEntity.ok(migracaoRelatorioService.processar(
                new MigracaoExecutarRequest(MigracaoModo.DRY_RUN, java.util.List.of())
        ));
    }

    @PostMapping("/validate-only")
    @Operation(summary = "Somente auditoria e inconsistências")
    public ResponseEntity<MigracaoRelatorioResponse> validateOnly() {
        garantirHabilitado();
        return ResponseEntity.ok(migracaoRelatorioService.processar(
                new MigracaoExecutarRequest(MigracaoModo.VALIDATE_ONLY, java.util.List.of())
        ));
    }

    @PostMapping("/execute")
    @Operation(summary = "Executa fases explicitamente (idempotente; requer lista de fases)")
    public ResponseEntity<MigracaoRelatorioResponse> execute(@Valid @RequestBody MigracaoExecutarRequest request) {
        garantirHabilitado();
        if (request.modo() != MigracaoModo.EXECUTE) {
            throw new BusinessException(
                    "MIG_MODO_INVALIDO",
                    "Use modo EXECUTE neste endpoint ou chame /dry-run.",
                    HttpStatus.BAD_REQUEST
            );
        }
        return ResponseEntity.ok(migracaoRelatorioService.processar(request));
    }

    @PostMapping("/processar")
    @Operation(summary = "Entrada genérica (modo + fases opcionais)")
    public ResponseEntity<MigracaoRelatorioResponse> processar(@Valid @RequestBody MigracaoExecutarRequest request) {
        garantirHabilitado();
        return ResponseEntity.ok(migracaoRelatorioService.processar(request));
    }

    private void garantirHabilitado() {
        if (!migracaoProperties.isConfigured()) {
            throw new BusinessException(
                    "MIG_NAO_CONFIGURADA",
                    "Migração desabilitada. Configure custocerto.migracao.enabled=true, supabase-url e supabase-key.",
                    HttpStatus.SERVICE_UNAVAILABLE
            );
        }
    }
}
