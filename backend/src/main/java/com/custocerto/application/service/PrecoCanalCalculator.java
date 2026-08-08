package com.custocerto.application.service;

import com.custocerto.exception.BusinessException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;

@Component
public class PrecoCanalCalculator {

    private static final BigDecimal CEM = new BigDecimal("100");
    private static final int SCALE_INTERNO = 10;
    private static final int SCALE_MONETARIO = 4;

    /**
     * Preço sugerido = (Preço Base + Taxa fixa) / (1 - Taxa percentual).
     * Utiliza {@link BigDecimal} em todas as etapas.
     */
    public BigDecimal calcularPrecoSugerido(
            BigDecimal precoBase,
            BigDecimal taxaPercentual,
            BigDecimal taxaFixa
    ) {
        BigDecimal base = normalizarNaoNegativo(precoBase, "Preço base");
        BigDecimal percentual = normalizarTaxaPercentual(taxaPercentual);
        BigDecimal fixa = normalizarNaoNegativo(taxaFixa, "Taxa fixa");

        if (percentual.signum() == 0 && fixa.signum() == 0) {
            return base.setScale(SCALE_MONETARIO, RoundingMode.HALF_UP);
        }

        BigDecimal numerador = base.add(fixa);
        BigDecimal fatorPercentual = percentual.divide(CEM, SCALE_INTERNO, RoundingMode.HALF_UP);
        BigDecimal divisor = BigDecimal.ONE.subtract(fatorPercentual);

        if (divisor.signum() <= 0) {
            throw new BusinessException(
                    "CANAL_TAXA_PERCENTUAL_INVALIDA",
                    "Taxa percentual deve ser menor que 100%.",
                    HttpStatus.BAD_REQUEST
            );
        }

        return numerador.divide(divisor, SCALE_MONETARIO, RoundingMode.HALF_UP);
    }

    public void validarTaxaPercentual(BigDecimal taxaPercentual) {
        normalizarTaxaPercentual(taxaPercentual);
    }

    public void validarTaxaFixa(BigDecimal taxaFixa) {
        normalizarNaoNegativo(taxaFixa, "Taxa fixa");
    }

    public void validarPrecoSalvo(BigDecimal preco) {
        if (preco == null || preco.signum() <= 0) {
            throw new BusinessException(
                    "CANAL_PRECO_INVALIDO",
                    "Preço deve ser maior que zero.",
                    HttpStatus.BAD_REQUEST
            );
        }
        if (preco.scale() > SCALE_MONETARIO) {
            throw new BusinessException(
                    "CANAL_PRECO_INVALIDO",
                    "Preço deve usar no máximo 4 casas decimais.",
                    HttpStatus.BAD_REQUEST
            );
        }
    }

    private static BigDecimal normalizarTaxaPercentual(BigDecimal taxaPercentual) {
        BigDecimal valor = taxaPercentual == null ? BigDecimal.ZERO : taxaPercentual;
        if (valor.signum() < 0) {
            throw new BusinessException(
                    "CANAL_TAXA_PERCENTUAL_INVALIDA",
                    "Taxa percentual não pode ser negativa.",
                    HttpStatus.BAD_REQUEST
            );
        }
        if (valor.compareTo(CEM) >= 0) {
            throw new BusinessException(
                    "CANAL_TAXA_PERCENTUAL_INVALIDA",
                    "Taxa percentual deve ser menor que 100%.",
                    HttpStatus.BAD_REQUEST
            );
        }
        if (valor.scale() > SCALE_MONETARIO) {
            throw new BusinessException(
                    "CANAL_TAXA_PERCENTUAL_INVALIDA",
                    "Taxa percentual deve usar no máximo 4 casas decimais.",
                    HttpStatus.BAD_REQUEST
            );
        }
        return valor;
    }

    private static BigDecimal normalizarNaoNegativo(BigDecimal valor, String rotulo) {
        BigDecimal normalizado = valor == null ? BigDecimal.ZERO : valor;
        if (normalizado.signum() < 0) {
            throw new BusinessException(
                    "VAL_ERRO_VALIDACAO",
                    rotulo + " não pode ser negativo.",
                    HttpStatus.BAD_REQUEST
            );
        }
        if (normalizado.scale() > SCALE_MONETARIO) {
            throw new BusinessException(
                    "VAL_ERRO_VALIDACAO",
                    rotulo + " deve usar no máximo 4 casas decimais.",
                    HttpStatus.BAD_REQUEST
            );
        }
        return normalizado;
    }
}
