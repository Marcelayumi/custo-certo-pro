package com.custocerto.application.dto;

import com.custocerto.domain.model.TipoProduto;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

public record PrecificacaoSimulacaoResponse(
        UUID produtoId,
        String nomeProduto,
        TipoProduto tipoProduto,
        BigDecimal precoVendaAtual,
        BigDecimal precoUsadoNaSimulacao,
        BigDecimal custoBase,
        BigDecimal custoMaoDeObra,
        BigDecimal custoFixoRateado,
        BigDecimal custoDiretoTotal,
        BigDecimal totalTaxasPercentuais,
        BigDecimal totalTaxasFixas,
        BigDecimal valorTaxasSobrePreco,
        BigDecimal lucroLiquido,
        BigDecimal margemLiquidaPercentual,
        BigDecimal precoSugerido,
        List<PrecificacaoTaxaResponse> composicaoTaxas,
        List<String> avisos
) {
}
