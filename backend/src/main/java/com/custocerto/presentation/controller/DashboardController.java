package com.custocerto.presentation.controller;

import com.custocerto.application.dto.DashboardResponse;
import com.custocerto.application.service.DashboardService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "Dashboard", description = "Visão executiva consolidada do negócio")
public class DashboardController {

    private final DashboardService dashboardService;

    public DashboardController(DashboardService dashboardService) {
        this.dashboardService = dashboardService;
    }

    @GetMapping("/dashboard")
    @Operation(summary = "Dashboard executivo (mês atual se mes omitido)")
    public ResponseEntity<DashboardResponse> dashboard(
            @RequestParam(required = false) String mes
    ) {
        return ResponseEntity.ok(dashboardService.dashboard(mes));
    }
}
