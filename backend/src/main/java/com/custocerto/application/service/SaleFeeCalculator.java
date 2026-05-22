package com.custocerto.application.service;

import com.custocerto.application.dto.PrecificacaoTaxaResponse;
import com.custocerto.domain.model.TipoTaxaVenda;
import com.custocerto.exception.BusinessException;
import com.custocerto.infrastructure.persistence.entity.TaxaVendaEntity;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;

@Component
public class SaleFeeCalculator {

    public static final int MONEY_SCALE = 4;
    public static final int MARGEM_SCALE = 4;
    private static final BigDecimal CEM = new BigDecimal("100");

    public record TaxasAgregadas(
            BigDecimal totalTaxasPercentuais,
            BigDecimal totalTaxasFixas,
            List<PrecificacaoTaxaResponse> composicao
    ) {
    }

    public TaxasAgregadas agregarTaxas(List<TaxaVendaEntity> taxasAtivasVinculadas) {
        BigDecimal totalPercentual = BigDecimal.ZERO;
        BigDecimal totalFixo = BigDecimal.ZERO;
        List<PrecificacaoTaxaResponse> composicao = new ArrayList<>();

        for (TaxaVendaEntity taxa : taxasAtivasVinculadas) {
            if (taxa.getTipo() == TipoTaxaVenda.PERCENTUAL_SOBRE_PRECO) {
                totalPercentual = totalPercentual.add(taxa.getValor());
            } else {
                totalFixo = totalFixo.add(taxa.getValor());
            }
            composicao.add(new PrecificacaoTaxaResponse(
                    taxa.getId(),
                    taxa.getNome(),
                    taxa.getTipo(),
                    taxa.getValor(),
                    BigDecimal.ZERO
            ));
        }

        totalPercentual = totalPercentual.setScale(MONEY_SCALE, RoundingMode.HALF_UP);
        totalFixo = totalFixo.setScale(MONEY_SCALE, RoundingMode.HALF_UP);
        return new TaxasAgregadas(totalPercentual, totalFixo, composicao);
    }

    public void validarPercentuais(BigDecimal totalTaxasPercentuais) {
        if (totalTaxasPercentuais.compareTo(CEM) >= 0) {
            throw new BusinessException(
                    "PRE_TAXAS_PERCENTUAIS_INVALIDAS",
                    "A soma das taxas percentuais deve ser menor que 100%.",
                    HttpStatus.BAD_REQUEST
            );
        }
    }

    public BigDecimal valorTaxasSobrePreco(
            BigDecimal preco,
            BigDecimal totalTaxasPercentuais,
            BigDecimal totalTaxasFixas
    ) {
        BigDecimal percentual = preco
                .multiply(totalTaxasPercentuais)
                .divide(CEM, MONEY_SCALE, RoundingMode.HALF_UP);
        return percentual.add(totalTaxasFixas).setScale(MONEY_SCALE, RoundingMode.HALF_UP);
    }

    public List<PrecificacaoTaxaResponse> composicaoComValoresCalculados(
            List<PrecificacaoTaxaResponse> composicaoBase,
            BigDecimal preco
    ) {
        return composicaoBase.stream()
                .map(t -> {
                    BigDecimal calculado = t.tipo() == TipoTaxaVenda.PERCENTUAL_SOBRE_PRECO
                            ? preco.multiply(t.valor()).divide(CEM, MONEY_SCALE, RoundingMode.HALF_UP)
                            : t.valor().setScale(MONEY_SCALE, RoundingMode.HALF_UP);
                    return new PrecificacaoTaxaResponse(
                            t.taxaVendaId(),
                            t.nome(),
                            t.tipo(),
                            t.valor(),
                            calculado
                    );
                })
                .toList();
    }

    public BigDecimal margemLiquidaPercentual(BigDecimal lucroLiquido, BigDecimal precoUsado) {
        if (precoUsado.compareTo(BigDecimal.ZERO) == 0) {
            return BigDecimal.ZERO.setScale(MARGEM_SCALE, RoundingMode.HALF_UP);
        }
        return lucroLiquido
                .multiply(CEM)
                .divide(precoUsado, MARGEM_SCALE, RoundingMode.HALF_UP);
    }

    /**
     * {@code (custoDireto + lucroDesejado + taxasFixas + custoFixo) / (1 - percentual/100)}
     */
    public BigDecimal precoSugerido(
            BigDecimal custoDiretoTotal,
            BigDecimal lucroDesejadoReais,
            BigDecimal totalTaxasFixas,
            BigDecimal custoFixoRateado,
            BigDecimal totalTaxasPercentuais
    ) {
        BigDecimal numerador = custoDiretoTotal
                .add(lucroDesejadoReais)
                .add(totalTaxasFixas)
                .add(custoFixoRateado);
        BigDecimal divisor = BigDecimal.ONE.subtract(
                totalTaxasPercentuais.divide(CEM, 8, RoundingMode.HALF_UP)
        );
        return numerador.divide(divisor, MONEY_SCALE, RoundingMode.HALF_UP);
    }
}
