package com.custocerto.application.service;

import com.custocerto.application.dto.FaturamentoDiarioResponse;
import com.custocerto.application.dto.FaturamentoDiarioUpsertRequest;
import com.custocerto.application.dto.FaturamentoMesResponse;
import com.custocerto.application.mapper.FaturamentoDiarioMapper;
import com.custocerto.exception.BusinessException;
import com.custocerto.infrastructure.persistence.entity.FaturamentoDiarioEntity;
import com.custocerto.infrastructure.persistence.entity.NegocioEntity;
import com.custocerto.infrastructure.persistence.repository.FaturamentoDiarioJpaRepository;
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
import java.util.UUID;

@Service
public class FaturamentoDiarioService {

    private static final int MONEY_SCALE = 4;
    private static final DateTimeFormatter MES_FORMATTER = DateTimeFormatter.ofPattern("yyyy-MM");

    private final MvpNegocioResolver mvpNegocioResolver;
    private final FaturamentoDiarioJpaRepository faturamentoDiarioJpaRepository;
    private final FaturamentoDiarioMapper faturamentoDiarioMapper;
    private final DailyRevenueValidator dailyRevenueValidator;

    public FaturamentoDiarioService(
            MvpNegocioResolver mvpNegocioResolver,
            FaturamentoDiarioJpaRepository faturamentoDiarioJpaRepository,
            FaturamentoDiarioMapper faturamentoDiarioMapper,
            DailyRevenueValidator dailyRevenueValidator
    ) {
        this.mvpNegocioResolver = mvpNegocioResolver;
        this.faturamentoDiarioJpaRepository = faturamentoDiarioJpaRepository;
        this.faturamentoDiarioMapper = faturamentoDiarioMapper;
        this.dailyRevenueValidator = dailyRevenueValidator;
    }

    @Transactional
    public FaturamentoDiarioResponse upsert(LocalDate dia, FaturamentoDiarioUpsertRequest request) {
        NegocioEntity negocio = mvpNegocioResolver.resolveOrThrow();
        UUID negocioId = negocio.getId();

        boolean detalhar = Boolean.TRUE.equals(request.detalharPagamento());
        BigDecimal vCred = nz(request.valorCredito());
        BigDecimal vDeb = nz(request.valorDebito());
        BigDecimal vPix = nz(request.valorPix());
        BigDecimal vDin = nz(request.valorDinheiro());
        BigDecimal valorTotal = request.valorTotal().setScale(MONEY_SCALE, RoundingMode.HALF_UP);

        if (!detalhar) {
            vCred = BigDecimal.ZERO.setScale(MONEY_SCALE, RoundingMode.HALF_UP);
            vDeb = BigDecimal.ZERO.setScale(MONEY_SCALE, RoundingMode.HALF_UP);
            vPix = BigDecimal.ZERO.setScale(MONEY_SCALE, RoundingMode.HALF_UP);
            vDin = BigDecimal.ZERO.setScale(MONEY_SCALE, RoundingMode.HALF_UP);
        }

        dailyRevenueValidator.validarUpsert(valorTotal, detalhar, vCred, vDeb, vPix, vDin);

        OffsetDateTime agora = OffsetDateTime.now();
        var existente = faturamentoDiarioJpaRepository.findByNegocio_IdAndDia(negocioId, dia);

        if (existente.isPresent()) {
            FaturamentoDiarioEntity entity = existente.get();
            if (request.version() != null && !request.version().equals(entity.getVersion())) {
                throw new BusinessException(
                        "CONFLITO_VERSAO",
                        "Este faturamento foi alterado por outra sessão. Consulte o registro e tente novamente.",
                        HttpStatus.CONFLICT
                );
            }
            faturamentoDiarioMapper.aplicarValores(entity, valorTotal, detalhar, vCred, vDeb, vPix, vDin, agora);
            return faturamentoDiarioMapper.toResponse(faturamentoDiarioJpaRepository.save(entity));
        }

        FaturamentoDiarioEntity novo = faturamentoDiarioMapper.toNewEntity(
                negocio,
                dia,
                valorTotal,
                detalhar,
                vCred,
                vDeb,
                vPix,
                vDin,
                agora,
                UUID.randomUUID()
        );
        return faturamentoDiarioMapper.toResponse(faturamentoDiarioJpaRepository.save(novo));
    }

    @Transactional(readOnly = true)
    public FaturamentoDiarioResponse obter(LocalDate dia) {
        UUID negocioId = mvpNegocioResolver.resolveOrThrow().getId();
        FaturamentoDiarioEntity entity = faturamentoDiarioJpaRepository.findByNegocio_IdAndDia(negocioId, dia)
                .orElseThrow(() -> new BusinessException(
                        "RECURSO_NAO_ENCONTRADO",
                        "Faturamento do dia não encontrado.",
                        HttpStatus.NOT_FOUND
                ));
        return faturamentoDiarioMapper.toResponse(entity);
    }

    @Transactional
    public void excluir(LocalDate dia) {
        UUID negocioId = mvpNegocioResolver.resolveOrThrow().getId();
        FaturamentoDiarioEntity entity = faturamentoDiarioJpaRepository.findByNegocio_IdAndDia(negocioId, dia)
                .orElseThrow(() -> new BusinessException(
                        "RECURSO_NAO_ENCONTRADO",
                        "Faturamento do dia não encontrado.",
                        HttpStatus.NOT_FOUND
                ));
        faturamentoDiarioJpaRepository.delete(entity);
    }

    @Transactional(readOnly = true)
    public FaturamentoMesResponse listarMes(String mesParam) {
        UUID negocioId = mvpNegocioResolver.resolveOrThrow().getId();
        YearMonth ym = resolverMes(mesParam);
        LocalDate inicio = ym.atDay(1);
        LocalDate fim = ym.atEndOfMonth();

        List<FaturamentoDiarioEntity> registros = faturamentoDiarioJpaRepository
                .findAllByNegocio_IdAndDiaBetweenOrderByDiaAsc(negocioId, inicio, fim);

        BigDecimal totalMensal = BigDecimal.ZERO.setScale(MONEY_SCALE, RoundingMode.HALF_UP);
        BigDecimal totalCredito = BigDecimal.ZERO.setScale(MONEY_SCALE, RoundingMode.HALF_UP);
        BigDecimal totalDebito = BigDecimal.ZERO.setScale(MONEY_SCALE, RoundingMode.HALF_UP);
        BigDecimal totalPix = BigDecimal.ZERO.setScale(MONEY_SCALE, RoundingMode.HALF_UP);
        BigDecimal totalDinheiro = BigDecimal.ZERO.setScale(MONEY_SCALE, RoundingMode.HALF_UP);

        List<FaturamentoDiarioResponse> dias = new ArrayList<>();
        for (FaturamentoDiarioEntity e : registros) {
            totalMensal = totalMensal.add(e.getValorTotal());
            totalCredito = totalCredito.add(e.getValorCredito());
            totalDebito = totalDebito.add(e.getValorDebito());
            totalPix = totalPix.add(e.getValorPix());
            totalDinheiro = totalDinheiro.add(e.getValorDinheiro());
            dias.add(faturamentoDiarioMapper.toResponse(e));
        }

        String mesStr = ym.format(MES_FORMATTER);
        return new FaturamentoMesResponse(
                mesStr,
                totalMensal.setScale(MONEY_SCALE, RoundingMode.HALF_UP),
                totalCredito.setScale(MONEY_SCALE, RoundingMode.HALF_UP),
                totalDebito.setScale(MONEY_SCALE, RoundingMode.HALF_UP),
                totalPix.setScale(MONEY_SCALE, RoundingMode.HALF_UP),
                totalDinheiro.setScale(MONEY_SCALE, RoundingMode.HALF_UP),
                List.copyOf(dias)
        );
    }

    private YearMonth resolverMes(String mesParam) {
        if (mesParam == null || mesParam.isBlank()) {
            return YearMonth.now();
        }
        try {
            return YearMonth.parse(mesParam.trim(), MES_FORMATTER);
        } catch (DateTimeParseException e) {
            throw new BusinessException(
                    "VAL_ERRO_VALIDACAO",
                    "Parâmetro mes deve estar no formato yyyy-MM (ex.: 2026-05).",
                    HttpStatus.BAD_REQUEST
            );
        }
    }

    private static BigDecimal nz(BigDecimal v) {
        if (v == null) {
            return BigDecimal.ZERO;
        }
        return v;
    }
}
