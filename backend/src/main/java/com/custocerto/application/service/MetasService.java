package com.custocerto.application.service;

import com.custocerto.application.dto.DemonstrativoMensalResponse;
import com.custocerto.application.dto.MetaProgressoResponse;
import com.custocerto.exception.BusinessException;
import com.custocerto.infrastructure.persistence.entity.ConfiguracaoNegocioEntity;
import com.custocerto.infrastructure.persistence.repository.ConfiguracaoNegocioJpaRepository;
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
public class MetasService {

    private static final DateTimeFormatter MES_FORMATTER = DateTimeFormatter.ofPattern("yyyy-MM");
    private static final BigDecimal CEM = new BigDecimal("100");
    private static final int MONEY_SCALE = FixedCostAllocationCalculator.MONEY_SCALE;
    private static final int PCT_SCALE = 4;

    private final MvpNegocioResolver mvpNegocioResolver;
    private final ConfiguracaoNegocioJpaRepository configuracaoNegocioJpaRepository;
    private final RelatorioMensalService relatorioMensalService;
    private final ProjecaoFaturamentoCalculator projecaoFaturamentoCalculator;

    public MetasService(
            MvpNegocioResolver mvpNegocioResolver,
            ConfiguracaoNegocioJpaRepository configuracaoNegocioJpaRepository,
            RelatorioMensalService relatorioMensalService,
            ProjecaoFaturamentoCalculator projecaoFaturamentoCalculator
    ) {
        this.mvpNegocioResolver = mvpNegocioResolver;
        this.configuracaoNegocioJpaRepository = configuracaoNegocioJpaRepository;
        this.relatorioMensalService = relatorioMensalService;
        this.projecaoFaturamentoCalculator = projecaoFaturamentoCalculator;
    }

    @Transactional(readOnly = true)
    public MetaProgressoResponse progresso(String mesQuery) {
        UUID negocioId = mvpNegocioResolver.resolveOrThrow().getId();
        YearMonth ym = resolverMesOuAtual(mesQuery);
        String mesStr = ym.format(MES_FORMATTER);

        ConfiguracaoNegocioEntity cfg = configuracaoNegocioJpaRepository.findByIdWithNegocio(negocioId)
                .orElseThrow(() -> new BusinessException(
                        "RECURSO_NAO_ENCONTRADO",
                        "Configuração do negócio não encontrada.",
                        HttpStatus.NOT_FOUND
                ));

        DemonstrativoMensalResponse demo = relatorioMensalService.demonstrativoMensal(mesStr);
        return montarProgresso(ym, mesStr, cfg, demo);
    }

    /**
     * Evita segunda execução do demonstrativo mensal quando o caller já obteve {@link DemonstrativoMensalResponse}.
     */
    @Transactional(readOnly = true)
    public MetaProgressoResponse progressoReutilizandoDemonstrativo(
            String mesQuery,
            DemonstrativoMensalResponse demonstrativo
    ) {
        UUID negocioId = mvpNegocioResolver.resolveOrThrow().getId();
        YearMonth ym = resolverMesOuAtual(mesQuery);
        String mesStr = ym.format(MES_FORMATTER);
        if (!mesStr.equals(demonstrativo.mes())) {
            throw new BusinessException(
                    "VAL_ERRO_VALIDACAO",
                    "Demonstrativo mensal não corresponde ao mês solicitado.",
                    HttpStatus.BAD_REQUEST
            );
        }

        ConfiguracaoNegocioEntity cfg = configuracaoNegocioJpaRepository.findByIdWithNegocio(negocioId)
                .orElseThrow(() -> new BusinessException(
                        "RECURSO_NAO_ENCONTRADO",
                        "Configuração do negócio não encontrada.",
                        HttpStatus.NOT_FOUND
                ));

        return montarProgresso(ym, mesStr, cfg, demonstrativo);
    }

    private MetaProgressoResponse montarProgresso(
            YearMonth ym,
            String mesStr,
            ConfiguracaoNegocioEntity cfg,
            DemonstrativoMensalResponse demo
    ) {
        BigDecimal metaMensal = cfg.getMetaFaturamentoMensal().setScale(MONEY_SCALE, RoundingMode.HALF_UP);
        BigDecimal realizado = demo.faturamentoTotal();
        int diasComFaturamento = demo.diasComFaturamento();
        int diasFuncionamentoMes = cfg.getDiasFuncionamentoMes();

        BigDecimal percentualMeta = BigDecimal.ZERO.setScale(PCT_SCALE, RoundingMode.HALF_UP);
        if (metaMensal.signum() > 0) {
            percentualMeta = realizado.multiply(CEM).divide(metaMensal, PCT_SCALE, RoundingMode.HALF_UP);
        }

        BigDecimal faltaParaMeta = metaMensal.subtract(realizado).setScale(MONEY_SCALE, RoundingMode.HALF_UP);
        if (faltaParaMeta.signum() < 0) {
            faltaParaMeta = BigDecimal.ZERO.setScale(MONEY_SCALE, RoundingMode.HALF_UP);
        }

        LocalDate hoje = LocalDate.now();
        int diasUteisDecorridos = projecaoFaturamentoCalculator.diasUteisDecorridos(
                ym,
                diasFuncionamentoMes,
                hoje
        );
        int diasRestantes = projecaoFaturamentoCalculator.diasUteisRestantes(
                ym,
                diasFuncionamentoMes,
                hoje
        );

        BigDecimal necessarioPorDia = BigDecimal.ZERO.setScale(MONEY_SCALE, RoundingMode.HALF_UP);
        if (faltaParaMeta.signum() > 0) {
            int divisorDiasRestantes = Math.max(diasRestantes, 1);
            necessarioPorDia = faltaParaMeta.divide(
                    BigDecimal.valueOf(divisorDiasRestantes),
                    MONEY_SCALE,
                    RoundingMode.HALF_UP
            );
        }

        BigDecimal mediaDiariaAtual = projecaoFaturamentoCalculator.mediaDiaria(realizado, diasUteisDecorridos);

        int diasNoMesCalendario = ym.lengthOfMonth();
        BigDecimal projecaoFaturamento = projecaoFaturamentoCalculator.projecaoMensal(
                mediaDiariaAtual,
                diasFuncionamentoMes
        );

        BigDecimal pontoEquilibrioMensal = demo.totalCustosFixosEfetivos()
                .add(demo.totalDespesasVariaveis())
                .setScale(MONEY_SCALE, RoundingMode.HALF_UP);

        int diasDivPontoEq = Math.max(diasFuncionamentoMes, 1);
        BigDecimal pontoEquilibrioDiario = pontoEquilibrioMensal.divide(
                BigDecimal.valueOf(diasDivPontoEq),
                MONEY_SCALE,
                RoundingMode.HALF_UP
        );

        BigDecimal resultadoAtual = demo.resultadoOperacional().setScale(MONEY_SCALE, RoundingMode.HALF_UP);
        BigDecimal resultadoProjetado = projecaoFaturamento.subtract(pontoEquilibrioMensal)
                .setScale(MONEY_SCALE, RoundingMode.HALF_UP);

        List<String> avisos = montarAvisos(metaMensal, diasComFaturamento, projecaoFaturamento, resultadoProjetado);

        return new MetaProgressoResponse(
                mesStr,
                metaMensal,
                realizado,
                percentualMeta,
                faltaParaMeta,
                diasComFaturamento,
                diasFuncionamentoMes,
                diasRestantes,
                necessarioPorDia,
                mediaDiariaAtual,
                diasNoMesCalendario,
                projecaoFaturamento,
                pontoEquilibrioMensal,
                pontoEquilibrioDiario,
                resultadoAtual,
                resultadoProjetado,
                List.copyOf(avisos)
        );
    }

    private YearMonth resolverMesOuAtual(String mesQuery) {
        if (mesQuery == null || mesQuery.isBlank()) {
            return YearMonth.now();
        }
        try {
            return YearMonth.parse(mesQuery.trim(), MES_FORMATTER);
        } catch (DateTimeParseException e) {
            throw new BusinessException(
                    "REL_MES_INVALIDO",
                    "Parâmetro mes deve estar no formato yyyy-MM (ex.: 2026-05).",
                    HttpStatus.BAD_REQUEST
            );
        }
    }

    private static List<String> montarAvisos(
            BigDecimal metaMensal,
            int diasComFaturamento,
            BigDecimal projecaoFaturamento,
            BigDecimal resultadoProjetado
    ) {
        List<String> avisos = new ArrayList<>();
        if (metaMensal.signum() == 0) {
            avisos.add("Meta mensal ainda não configurada.");
        }
        if (diasComFaturamento == 0) {
            avisos.add("Nenhum faturamento lançado no mês.");
        }
        if (metaMensal.signum() > 0 && projecaoFaturamento.compareTo(metaMensal) < 0) {
            avisos.add("No ritmo atual, a meta pode não ser atingida.");
        }
        if (resultadoProjetado.signum() < 0) {
            avisos.add("A projeção indica possível prejuízo no mês.");
        }
        return avisos;
    }
}
