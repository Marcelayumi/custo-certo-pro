package com.custocerto.application.service;

import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;

/**
 * Projeção e média diária com base nos dias úteis já decorridos no mês
 * (configuração de dias de funcionamento), não apenas nos dias com lançamento.
 */
@Component
public class ProjecaoFaturamentoCalculator {

  private static final int MONEY_SCALE = FixedCostAllocationCalculator.MONEY_SCALE;

  /**
   * Distribui os dias de funcionamento configurados proporcionalmente ao calendário do mês.
   * Ex.: 26 dias úteis em um mês de 30 dias → no dia 10 já se passaram 8 dias úteis.
   */
  public int diasUteisDecorridos(YearMonth mes, int diasFuncionamentoMes, LocalDate referencia) {
    int diasFunc = Math.max(diasFuncionamentoMes, 1);
    int diasCalendarioMes = mes.lengthOfMonth();
    YearMonth mesReferencia = YearMonth.from(referencia);

    if (mes.isAfter(mesReferencia)) {
      return 0;
    }

    int diaCalendarioReferencia = mes.isBefore(mesReferencia)
        ? diasCalendarioMes
        : referencia.getDayOfMonth();

    int decorridos = (int) Math.floor((long) diaCalendarioReferencia * diasFunc / diasCalendarioMes);

    if (mes.equals(mesReferencia)) {
      return Math.max(decorridos, 1);
    }
    return decorridos;
  }

  public int diasUteisRestantes(YearMonth mes, int diasFuncionamentoMes, LocalDate referencia) {
    int diasFunc = Math.max(diasFuncionamentoMes, 1);
    return Math.max(diasFunc - diasUteisDecorridos(mes, diasFuncionamentoMes, referencia), 0);
  }

  public BigDecimal mediaDiaria(BigDecimal faturamentoAcumulado, int diasUteisDecorridos) {
    if (diasUteisDecorridos <= 0 || faturamentoAcumulado == null) {
      return BigDecimal.ZERO.setScale(MONEY_SCALE, RoundingMode.HALF_UP);
    }
    return faturamentoAcumulado.divide(
        BigDecimal.valueOf(diasUteisDecorridos),
        MONEY_SCALE,
        RoundingMode.HALF_UP
    );
  }

  public BigDecimal projecaoMensal(BigDecimal mediaDiaria, int diasFuncionamentoMes) {
    int diasFunc = Math.max(diasFuncionamentoMes, 1);
    return mediaDiaria
        .multiply(BigDecimal.valueOf(diasFunc))
        .setScale(MONEY_SCALE, RoundingMode.HALF_UP);
  }
}
