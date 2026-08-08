package com.custocerto.application.dto;

import com.custocerto.domain.model.TipoLocalNegocio;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

public record ConfiguracaoNegocioResponse(
        UUID negocioId,
        String negocioNome,
        BigDecimal salarioProducao,
        BigDecimal proLabore,
        short diasProducaoMes,
        BigDecimal horasProducaoDia,
        BigDecimal custoHoraTrabalho,
        TipoLocalNegocio tipoLocal,
        short diasFuncionamentoMes,
        BigDecimal metaFaturamentoMensal,
        int volumeVendasMensalEstimado,
        BigDecimal fatorPopular,
        BigDecimal fatorMedio,
        BigDecimal fatorPremium,
        Long version,
        OffsetDateTime atualizadoEm
) {
}
