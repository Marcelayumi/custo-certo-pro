package com.custocerto.application.dto;

import java.math.BigDecimal;
import java.util.List;

public record MetaProgressoResponse(
        String mes,
        BigDecimal metaMensal,
        BigDecimal realizado,
        BigDecimal percentualMeta,
        BigDecimal faltaParaMeta,
        int diasComFaturamento,
        int diasFuncionamentoMes,
        int diasRestantes,
        BigDecimal necessarioPorDia,
        BigDecimal mediaDiariaAtual,
        int diasNoMesCalendario,
        BigDecimal projecaoFaturamento,
        BigDecimal pontoEquilibrioMensal,
        BigDecimal pontoEquilibrioDiario,
        BigDecimal resultadoAtual,
        BigDecimal resultadoProjetado,
        List<String> avisos
) {
}
