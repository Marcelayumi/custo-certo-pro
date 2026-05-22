package com.custocerto.application.service;

import com.custocerto.exception.BusinessException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;

@Component
public class DailyRevenueValidator {

    private static final int SCALE = 4;

    public void validarUpsert(
            BigDecimal valorTotal,
            boolean detalharPagamento,
            BigDecimal valorCredito,
            BigDecimal valorDebito,
            BigDecimal valorPix,
            BigDecimal valorDinheiro
    ) {
        if (valorTotal == null || valorTotal.signum() < 0) {
            throw new BusinessException(
                    "FAT_VALOR_NEGATIVO",
                    "Valor total não pode ser negativo.",
                    HttpStatus.BAD_REQUEST
            );
        }
        validarMeioNaoNegativo(valorCredito, "crédito");
        validarMeioNaoNegativo(valorDebito, "débito");
        validarMeioNaoNegativo(valorPix, "PIX");
        validarMeioNaoNegativo(valorDinheiro, "dinheiro");

        if (detalharPagamento) {
            BigDecimal soma = valorCredito
                    .add(valorDebito)
                    .add(valorPix)
                    .add(valorDinheiro)
                    .setScale(SCALE, RoundingMode.HALF_UP);
            BigDecimal total = valorTotal.setScale(SCALE, RoundingMode.HALF_UP);
            if (total.compareTo(soma) != 0) {
                throw new BusinessException(
                        "FAT_MEIOS_DIVERGENTES_DO_TOTAL",
                        "Com detalhamento ativo, a soma dos meios de pagamento deve ser igual ao valor total.",
                        HttpStatus.BAD_REQUEST
                );
            }
        }
    }

    private static void validarMeioNaoNegativo(BigDecimal valor, String label) {
        if (valor == null || valor.signum() < 0) {
            throw new BusinessException(
                    "FAT_VALOR_NEGATIVO",
                    "Valor de " + label + " não pode ser negativo.",
                    HttpStatus.BAD_REQUEST
            );
        }
    }
}
