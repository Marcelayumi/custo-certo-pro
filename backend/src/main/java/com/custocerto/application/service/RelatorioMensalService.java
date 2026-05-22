package com.custocerto.application.service;

import com.custocerto.application.dto.DemonstrativoMensalResponse;
import com.custocerto.application.dto.RateioCustosFixosResponse;
import com.custocerto.application.dto.TotaisPorFormaPagamentoResponse;
import com.custocerto.exception.BusinessException;
import com.custocerto.infrastructure.persistence.entity.DespesaVariavelEntity;
import com.custocerto.infrastructure.persistence.entity.FaturamentoDiarioEntity;
import com.custocerto.infrastructure.persistence.repository.CustoFixoJpaRepository;
import com.custocerto.infrastructure.persistence.repository.DespesaVariavelJpaRepository;
import com.custocerto.infrastructure.persistence.repository.FaturamentoDiarioJpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
public class RelatorioMensalService {

    private static final DateTimeFormatter MES_FORMATTER = DateTimeFormatter.ofPattern("yyyy-MM");
    private static final BigDecimal CEM = new BigDecimal("100");
    private static final int MONEY_SCALE = FixedCostAllocationCalculator.MONEY_SCALE;
    private static final int PCT_SCALE = 4;

    private final MvpNegocioResolver mvpNegocioResolver;
    private final FaturamentoDiarioJpaRepository faturamentoDiarioJpaRepository;
    private final DespesaVariavelJpaRepository despesaVariavelJpaRepository;
    private final CustoFixoJpaRepository custoFixoJpaRepository;
    private final CustoFixoService custoFixoService;

    public RelatorioMensalService(
            MvpNegocioResolver mvpNegocioResolver,
            FaturamentoDiarioJpaRepository faturamentoDiarioJpaRepository,
            DespesaVariavelJpaRepository despesaVariavelJpaRepository,
            CustoFixoJpaRepository custoFixoJpaRepository,
            CustoFixoService custoFixoService
    ) {
        this.mvpNegocioResolver = mvpNegocioResolver;
        this.faturamentoDiarioJpaRepository = faturamentoDiarioJpaRepository;
        this.despesaVariavelJpaRepository = despesaVariavelJpaRepository;
        this.custoFixoJpaRepository = custoFixoJpaRepository;
        this.custoFixoService = custoFixoService;
    }

    @Transactional(readOnly = true)
    public DemonstrativoMensalResponse demonstrativoMensal(String mesParam) {
        if (mesParam == null || mesParam.isBlank()) {
            throw new BusinessException(
                    "VAL_ERRO_VALIDACAO",
                    "Informe o mês no path (formato yyyy-MM).",
                    HttpStatus.BAD_REQUEST
            );
        }

        UUID negocioId = mvpNegocioResolver.resolveOrThrow().getId();

        YearMonth ym;
        try {
            ym = YearMonth.parse(mesParam.trim(), MES_FORMATTER);
        } catch (DateTimeParseException e) {
            throw new BusinessException(
                    "REL_MES_INVALIDO",
                    "Parâmetro mes deve estar no formato yyyy-MM (ex.: 2026-05).",
                    HttpStatus.BAD_REQUEST
            );
        }

        LocalDate inicio = ym.atDay(1);
        LocalDate fim = ym.atEndOfMonth();
        String mesStr = ym.format(MES_FORMATTER);

        List<FaturamentoDiarioEntity> faturamentos = faturamentoDiarioJpaRepository
                .findAllByNegocio_IdAndDiaBetweenOrderByDiaAsc(negocioId, inicio, fim);
        List<DespesaVariavelEntity> despesas = despesaVariavelJpaRepository
                .findAllByNegocio_IdAndDataCompetenciaBetweenOrderByDataCompetenciaDescCriadoEmDesc(
                        negocioId, inicio, fim
                );

        BigDecimal zero = BigDecimal.ZERO.setScale(MONEY_SCALE, RoundingMode.HALF_UP);

        BigDecimal faturamentoTotal = zero;
        BigDecimal fatCred = zero;
        BigDecimal fatDeb = zero;
        BigDecimal fatPix = zero;
        BigDecimal fatDin = zero;

        for (FaturamentoDiarioEntity f : faturamentos) {
            faturamentoTotal = faturamentoTotal.add(f.getValorTotal());
            fatCred = fatCred.add(f.getValorCredito());
            fatDeb = fatDeb.add(f.getValorDebito());
            fatPix = fatPix.add(f.getValorPix());
            fatDin = fatDin.add(f.getValorDinheiro());
        }

        int diasComFaturamento = faturamentos.size();
        int quantidadeLancamentosFaturamento = faturamentos.size();

        BigDecimal ticketMedio = zero;
        if (diasComFaturamento > 0) {
            ticketMedio = faturamentoTotal.divide(
                    BigDecimal.valueOf(diasComFaturamento),
                    MONEY_SCALE,
                    RoundingMode.HALF_UP
            );
        }

        BigDecimal totalDespesasVariaveis = zero;
        BigDecimal despCred = zero;
        BigDecimal despDeb = zero;
        BigDecimal despPix = zero;
        BigDecimal despDin = zero;

        for (DespesaVariavelEntity d : despesas) {
            BigDecimal v = d.getValor().setScale(MONEY_SCALE, RoundingMode.HALF_UP);
            totalDespesasVariaveis = totalDespesasVariaveis.add(v);
            switch (d.getFormaPagamento()) {
                case CREDITO -> despCred = despCred.add(v);
                case DEBITO -> despDeb = despDeb.add(v);
                case PIX -> despPix = despPix.add(v);
                case DINHEIRO -> despDin = despDin.add(v);
            }
        }

        int quantidadeLancamentosDespesas = despesas.size();

        RateioCustosFixosResponse rateio = custoFixoService.calcularRateio();
        BigDecimal totalCustosFixosEfetivos = rateio.totalEfetivo().setScale(MONEY_SCALE, RoundingMode.HALF_UP);

        BigDecimal resultadoOperacional = faturamentoTotal
                .subtract(totalCustosFixosEfetivos)
                .subtract(totalDespesasVariaveis)
                .setScale(MONEY_SCALE, RoundingMode.HALF_UP);

        BigDecimal margemOperacionalPercentual = percentualSobreFaturamento(resultadoOperacional, faturamentoTotal);
        BigDecimal pesoCustosFixosPercentual = percentualSobreFaturamento(totalCustosFixosEfetivos, faturamentoTotal);
        BigDecimal pesoDespesasVariaveisPercentual = percentualSobreFaturamento(totalDespesasVariaveis, faturamentoTotal);

        TotaisPorFormaPagamentoResponse totaisFat = new TotaisPorFormaPagamentoResponse(
                fatCred.setScale(MONEY_SCALE, RoundingMode.HALF_UP),
                fatDeb.setScale(MONEY_SCALE, RoundingMode.HALF_UP),
                fatPix.setScale(MONEY_SCALE, RoundingMode.HALF_UP),
                fatDin.setScale(MONEY_SCALE, RoundingMode.HALF_UP)
        );

        List<String> avisos = new ArrayList<>();
        if (faturamentos.isEmpty()) {
            avisos.add("Nenhum faturamento lançado no mês.");
        }
        if (despesas.isEmpty()) {
            avisos.add("Nenhuma despesa variável lançada no mês.");
        }
        boolean temCustoFixoAtivo = custoFixoJpaRepository
                .countByNegocio_IdAndExcluidoEmIsNullAndAtivoTrue(negocioId) > 0;
        if (!temCustoFixoAtivo) {
            avisos.add("Nenhum custo fixo ativo encontrado.");
        }

        return new DemonstrativoMensalResponse(
                mesStr,
                faturamentoTotal.setScale(MONEY_SCALE, RoundingMode.HALF_UP),
                diasComFaturamento,
                ticketMedio,
                totalDespesasVariaveis.setScale(MONEY_SCALE, RoundingMode.HALF_UP),
                totalCustosFixosEfetivos,
                resultadoOperacional,
                margemOperacionalPercentual,
                pesoCustosFixosPercentual,
                pesoDespesasVariaveisPercentual,
                totaisFat,
                despCred.setScale(MONEY_SCALE, RoundingMode.HALF_UP),
                despDeb.setScale(MONEY_SCALE, RoundingMode.HALF_UP),
                despPix.setScale(MONEY_SCALE, RoundingMode.HALF_UP),
                despDin.setScale(MONEY_SCALE, RoundingMode.HALF_UP),
                quantidadeLancamentosDespesas,
                quantidadeLancamentosFaturamento,
                List.copyOf(avisos)
        );
    }

    private static BigDecimal percentualSobreFaturamento(BigDecimal parte, BigDecimal faturamentoTotal) {
        if (faturamentoTotal == null || faturamentoTotal.signum() <= 0) {
            return BigDecimal.ZERO.setScale(PCT_SCALE, RoundingMode.HALF_UP);
        }
        return parte.multiply(CEM).divide(faturamentoTotal, PCT_SCALE, RoundingMode.HALF_UP);
    }
}
