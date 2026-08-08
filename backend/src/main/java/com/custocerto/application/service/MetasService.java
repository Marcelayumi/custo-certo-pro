package com.custocerto.application.service;

import com.custocerto.application.dto.DemonstrativoMensalResponse;
import com.custocerto.application.dto.MetaMensalResponse;
import com.custocerto.application.dto.MetaMensalUpsertRequest;
import com.custocerto.application.dto.MetaProgressoResponse;
import com.custocerto.exception.BusinessException;
import com.custocerto.infrastructure.persistence.entity.ConfiguracaoNegocioEntity;
import com.custocerto.infrastructure.persistence.entity.MetaMensalEntity;
import com.custocerto.infrastructure.persistence.entity.NegocioEntity;
import com.custocerto.infrastructure.persistence.repository.ConfiguracaoNegocioJpaRepository;
import com.custocerto.infrastructure.persistence.repository.MetaMensalJpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
public class MetasService {

    private static final DateTimeFormatter MES_FORMATTER = DateTimeFormatter.ofPattern("yyyy-MM");
    private static final BigDecimal CEM = new BigDecimal("100");
    private static final int MONEY_SCALE = FixedCostAllocationCalculator.MONEY_SCALE;
    private static final int PCT_SCALE = 4;

    private final MvpNegocioResolver mvpNegocioResolver;
    private final ConfiguracaoNegocioJpaRepository configuracaoNegocioJpaRepository;
    private final MetaMensalJpaRepository metaMensalJpaRepository;
    private final RelatorioMensalService relatorioMensalService;
    private final ProjecaoFaturamentoCalculator projecaoFaturamentoCalculator;

    public MetasService(
            MvpNegocioResolver mvpNegocioResolver,
            ConfiguracaoNegocioJpaRepository configuracaoNegocioJpaRepository,
            MetaMensalJpaRepository metaMensalJpaRepository,
            RelatorioMensalService relatorioMensalService,
            ProjecaoFaturamentoCalculator projecaoFaturamentoCalculator
    ) {
        this.mvpNegocioResolver = mvpNegocioResolver;
        this.configuracaoNegocioJpaRepository = configuracaoNegocioJpaRepository;
        this.metaMensalJpaRepository = metaMensalJpaRepository;
        this.relatorioMensalService = relatorioMensalService;
        this.projecaoFaturamentoCalculator = projecaoFaturamentoCalculator;
    }

    @Transactional(readOnly = true)
    public MetaMensalResponse obterMetaMensal(String mesQuery) {
        NegocioEntity negocio = mvpNegocioResolver.resolveOrThrow();
        YearMonth ym = resolverMesOuAtual(mesQuery);
        String mesStr = ym.format(MES_FORMATTER);

        Optional<MetaMensalEntity> encontrada =
                metaMensalJpaRepository.findByNegocio_IdAndMes(negocio.getId(), mesStr);

        if (encontrada.isEmpty()) {
            int diasPadrao = diasFuncionamentoPadrao(negocio.getId());
            return new MetaMensalResponse(mesStr, BigDecimal.ZERO.setScale(MONEY_SCALE, RoundingMode.HALF_UP),
                    diasPadrao, false, null);
        }

        MetaMensalEntity entity = encontrada.get();
        return new MetaMensalResponse(
                mesStr,
                entity.getValorMeta().setScale(MONEY_SCALE, RoundingMode.HALF_UP),
                entity.getDiasFuncionamento(),
                entity.getValorMeta().signum() > 0,
                entity.getVersion()
        );
    }

    @Transactional
    public MetaMensalResponse salvarMetaMensal(String mesQuery, MetaMensalUpsertRequest request) {
        NegocioEntity negocio = mvpNegocioResolver.resolveOrThrow();
        YearMonth ym = resolverMesOuAtual(mesQuery);
        String mesStr = ym.format(MES_FORMATTER);

        BigDecimal valorMeta = request.valorMeta().setScale(MONEY_SCALE, RoundingMode.HALF_UP);
        short dias = request.diasFuncionamento().shortValue();
        OffsetDateTime agora = OffsetDateTime.now();

        MetaMensalEntity entity = metaMensalJpaRepository
                .findByNegocio_IdAndMes(negocio.getId(), mesStr)
                .orElseGet(() -> {
                    MetaMensalEntity nova = new MetaMensalEntity();
                    nova.setId(UUID.randomUUID());
                    nova.setNegocio(negocio);
                    nova.setMes(mesStr);
                    nova.setCriadoEm(agora);
                    return nova;
                });

        if (entity.getVersion() != null
                && request.version() != null
                && !request.version().equals(entity.getVersion())) {
            throw new BusinessException(
                    "CONFLITO_VERSAO",
                    "Esta meta foi alterada por outra sessão. Atualize a tela e tente novamente.",
                    HttpStatus.CONFLICT
            );
        }

        entity.setValorMeta(valorMeta);
        entity.setDiasFuncionamento(dias);
        entity.setAtualizadoEm(agora);

        MetaMensalEntity salva = metaMensalJpaRepository.save(entity);

        // Mantém espelho na config global apenas quando for o mês corrente (onboarding/dashboard legado).
        if (ym.equals(YearMonth.now())) {
            sincronizarConfigGlobal(negocio.getId(), valorMeta, dias);
        }

        return new MetaMensalResponse(
                mesStr,
                salva.getValorMeta().setScale(MONEY_SCALE, RoundingMode.HALF_UP),
                salva.getDiasFuncionamento(),
                salva.getValorMeta().signum() > 0,
                salva.getVersion()
        );
    }

    @Transactional(readOnly = true)
    public MetaProgressoResponse progresso(String mesQuery) {
        UUID negocioId = mvpNegocioResolver.resolveOrThrow().getId();
        YearMonth ym = resolverMesOuAtual(mesQuery);
        String mesStr = ym.format(MES_FORMATTER);

        DemonstrativoMensalResponse demo = relatorioMensalService.demonstrativoMensal(mesStr);
        return montarProgresso(negocioId, ym, mesStr, demo);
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

        return montarProgresso(negocioId, ym, mesStr, demonstrativo);
    }

    private MetaProgressoResponse montarProgresso(
            UUID negocioId,
            YearMonth ym,
            String mesStr,
            DemonstrativoMensalResponse demo
    ) {
        MetaMensalSnapshot metaMes = resolverMetaDoMes(negocioId, mesStr);

        BigDecimal metaMensal = metaMes.valorMeta();
        BigDecimal realizado = demo.faturamentoTotal();
        int diasComFaturamento = demo.diasComFaturamento();
        int diasFuncionamentoMes = metaMes.diasFuncionamento();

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
        BigDecimal projecaoFaturamento = metaMensal.signum() > 0
                ? projecaoFaturamentoCalculator.projecaoMensal(mediaDiariaAtual, diasFuncionamentoMes)
                : BigDecimal.ZERO.setScale(MONEY_SCALE, RoundingMode.HALF_UP);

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

    private MetaMensalSnapshot resolverMetaDoMes(UUID negocioId, String mesStr) {
        Optional<MetaMensalEntity> encontrada =
                metaMensalJpaRepository.findByNegocio_IdAndMes(negocioId, mesStr);

        if (encontrada.isPresent()) {
            MetaMensalEntity entity = encontrada.get();
            return new MetaMensalSnapshot(
                    entity.getValorMeta().setScale(MONEY_SCALE, RoundingMode.HALF_UP),
                    entity.getDiasFuncionamento()
            );
        }

        return new MetaMensalSnapshot(
                BigDecimal.ZERO.setScale(MONEY_SCALE, RoundingMode.HALF_UP),
                diasFuncionamentoPadrao(negocioId)
        );
    }

    private int diasFuncionamentoPadrao(UUID negocioId) {
        return configuracaoNegocioJpaRepository.findByIdWithNegocio(negocioId)
                .map(cfg -> (int) cfg.getDiasFuncionamentoMes())
                .orElse(26);
    }

    private void sincronizarConfigGlobal(UUID negocioId, BigDecimal valorMeta, short dias) {
        configuracaoNegocioJpaRepository.findByIdWithNegocio(negocioId).ifPresent(cfg -> {
            cfg.setMetaFaturamentoMensal(valorMeta);
            cfg.setDiasFuncionamentoMes(dias);
            cfg.setAtualizadoEm(OffsetDateTime.now());
            configuracaoNegocioJpaRepository.save(cfg);
        });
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

    private record MetaMensalSnapshot(BigDecimal valorMeta, int diasFuncionamento) {
    }
}
