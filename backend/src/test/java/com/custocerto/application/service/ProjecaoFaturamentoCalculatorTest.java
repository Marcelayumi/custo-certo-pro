package com.custocerto.application.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;

import static org.junit.jupiter.api.Assertions.assertEquals;

class ProjecaoFaturamentoCalculatorTest {

  private ProjecaoFaturamentoCalculator calculator;

  @BeforeEach
  void setUp() {
    calculator = new ProjecaoFaturamentoCalculator();
  }

  @Test
  void diasUteisDecorridos_distribuiProporcionalmenteAoCalendario() {
    YearMonth mes = YearMonth.of(2026, 4);
    LocalDate referencia = LocalDate.of(2026, 4, 10);

    assertEquals(8, calculator.diasUteisDecorridos(mes, 26, referencia));
  }

  @Test
  void primeiroDiaDoMes_contaPeloMenosUmDiaUtil() {
    YearMonth mes = YearMonth.of(2026, 7);
    LocalDate referencia = LocalDate.of(2026, 7, 1);

    assertEquals(1, calculator.diasUteisDecorridos(mes, 26, referencia));
  }

  @Test
  void mesPassado_usaMesCompleto() {
    YearMonth mes = YearMonth.of(2026, 3);
    LocalDate referencia = LocalDate.of(2026, 7, 5);

    assertEquals(26, calculator.diasUteisDecorridos(mes, 26, referencia));
  }

  @Test
  void exemploNegocio_mediaEProjecaoRealistas() {
    YearMonth mes = YearMonth.of(2026, 4);
    LocalDate referencia = LocalDate.of(2026, 4, 10);
    int diasFuncionamento = 26;
    BigDecimal faturamento = new BigDecimal("1954.00");

    int diasDecorridos = calculator.diasUteisDecorridos(mes, diasFuncionamento, referencia);
    BigDecimal media = calculator.mediaDiaria(faturamento, diasDecorridos);
    BigDecimal projecao = calculator.projecaoMensal(media, diasFuncionamento);

    assertEquals(8, diasDecorridos);
    assertEquals(new BigDecimal("244.2500"), media);
    assertEquals(new BigDecimal("6350.5000"), projecao);
  }

  @Test
  void semFaturamento_projecaoZero() {
    BigDecimal media = calculator.mediaDiaria(BigDecimal.ZERO, 8);
    BigDecimal projecao = calculator.projecaoMensal(media, 26);

    assertEquals(new BigDecimal("0.0000"), media);
    assertEquals(new BigDecimal("0.0000"), projecao);
  }
}
