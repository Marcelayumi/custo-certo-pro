package com.custocerto.application.service;

import com.custocerto.application.dto.RateioCustoFixoItemResponse;
import com.custocerto.application.dto.RateioCustosFixosResponse;
import com.custocerto.infrastructure.persistence.entity.CustoFixoEntity;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;

@Component
public class FixedCostAllocationCalculator {

    public static final int MONEY_SCALE = 4;
    private static final BigDecimal CEM = new BigDecimal("100");

    public BigDecimal valorEfetivo(BigDecimal valorMensal, boolean compartilhado, BigDecimal percentualNegocio) {
        if (compartilhado) {
            return valorMensal
                    .multiply(percentualNegocio)
                    .divide(CEM, MONEY_SCALE, RoundingMode.HALF_UP);
        }
        return valorMensal.setScale(MONEY_SCALE, RoundingMode.HALF_UP);
    }

    public RateioCustosFixosResponse calcularRateio(List<CustoFixoEntity> custosAtivos, int volumeVendasMensalEstimado) {
        BigDecimal totalBruto = BigDecimal.ZERO;
        BigDecimal totalEfetivo = BigDecimal.ZERO;
        List<RateioCustoFixoItemResponse> itens = new ArrayList<>();

        for (CustoFixoEntity custo : custosAtivos) {
            BigDecimal valorMensal = custo.getValorMensal();
            BigDecimal efetivo = valorEfetivo(valorMensal, custo.isCompartilhado(), custo.getPercentualNegocio());
            totalBruto = totalBruto.add(valorMensal);
            totalEfetivo = totalEfetivo.add(efetivo);
            itens.add(new RateioCustoFixoItemResponse(
                    custo.getId(),
                    custo.getNome(),
                    valorMensal,
                    custo.isCompartilhado(),
                    custo.getPercentualNegocio(),
                    efetivo
            ));
        }

        totalBruto = totalBruto.setScale(MONEY_SCALE, RoundingMode.HALF_UP);
        totalEfetivo = totalEfetivo.setScale(MONEY_SCALE, RoundingMode.HALF_UP);

        BigDecimal custoFixoPorUnidade = totalEfetivo.divide(
                BigDecimal.valueOf(volumeVendasMensalEstimado),
                MONEY_SCALE,
                RoundingMode.HALF_UP
        );

        return new RateioCustosFixosResponse(
                volumeVendasMensalEstimado,
                totalBruto,
                totalEfetivo,
                custoFixoPorUnidade,
                itens
        );
    }
}
