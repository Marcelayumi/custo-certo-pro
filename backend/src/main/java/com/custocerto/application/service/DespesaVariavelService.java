package com.custocerto.application.service;

import com.custocerto.application.dto.DespesaVariavelCreateRequest;
import com.custocerto.application.dto.DespesaVariavelResponse;
import com.custocerto.application.dto.DespesaVariavelUpdateRequest;
import com.custocerto.application.mapper.DespesaVariavelMapper;
import com.custocerto.exception.BusinessException;
import com.custocerto.infrastructure.persistence.entity.DespesaVariavelEntity;
import com.custocerto.infrastructure.persistence.entity.NegocioEntity;
import com.custocerto.infrastructure.persistence.repository.DespesaVariavelJpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.UUID;

@Service
public class DespesaVariavelService {

    private static final DateTimeFormatter MES_FORMATTER = DateTimeFormatter.ofPattern("yyyy-MM");

    private final MvpNegocioResolver mvpNegocioResolver;
    private final DespesaVariavelJpaRepository despesaVariavelJpaRepository;
    private final DespesaVariavelMapper despesaVariavelMapper;

    public DespesaVariavelService(
            MvpNegocioResolver mvpNegocioResolver,
            DespesaVariavelJpaRepository despesaVariavelJpaRepository,
            DespesaVariavelMapper despesaVariavelMapper
    ) {
        this.mvpNegocioResolver = mvpNegocioResolver;
        this.despesaVariavelJpaRepository = despesaVariavelJpaRepository;
        this.despesaVariavelMapper = despesaVariavelMapper;
    }

    @Transactional
    public DespesaVariavelResponse criar(DespesaVariavelCreateRequest request) {
        NegocioEntity negocio = mvpNegocioResolver.resolveOrThrow();
        String descricao = validarDescricao(request.descricao());
        validarDataCompetencia(request.dataCompetencia());
        validarValor(request.valor());

        OffsetDateTime agora = OffsetDateTime.now();
        DespesaVariavelEntity entity = despesaVariavelMapper.toNewEntity(
                descricao,
                request,
                negocio,
                agora,
                UUID.randomUUID()
        );
        return despesaVariavelMapper.toResponse(despesaVariavelJpaRepository.save(entity));
    }

    @Transactional(readOnly = true)
    public List<DespesaVariavelResponse> listar(String mes, LocalDate dataInicio, LocalDate dataFim) {
        UUID negocioId = mvpNegocioResolver.resolveOrThrow().getId();
        Periodo periodo = resolverPeriodoListagem(mes, dataInicio, dataFim);
        return despesaVariavelJpaRepository
                .findAllByNegocio_IdAndDataCompetenciaBetweenOrderByDataCompetenciaDescCriadoEmDesc(
                        negocioId,
                        periodo.inicio(),
                        periodo.fim()
                )
                .stream()
                .map(despesaVariavelMapper::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public DespesaVariavelResponse obterPorId(UUID id) {
        UUID negocioId = mvpNegocioResolver.resolveOrThrow().getId();
        return despesaVariavelMapper.toResponse(buscar(id, negocioId));
    }

    @Transactional
    public DespesaVariavelResponse atualizar(UUID id, DespesaVariavelUpdateRequest request) {
        UUID negocioId = mvpNegocioResolver.resolveOrThrow().getId();
        DespesaVariavelEntity entity = buscar(id, negocioId);

        if (request.version() != null && !request.version().equals(entity.getVersion())) {
            throw new BusinessException(
                    "CONFLITO_VERSAO",
                    "Esta despesa foi alterada por outra sessão. Atualize a lista e tente novamente.",
                    HttpStatus.CONFLICT
            );
        }

        String descricao = validarDescricao(request.descricao());
        validarDataCompetencia(request.dataCompetencia());
        validarValor(request.valor());

        despesaVariavelMapper.applyUpdate(entity, descricao, request);
        entity.setAtualizadoEm(OffsetDateTime.now());

        return despesaVariavelMapper.toResponse(despesaVariavelJpaRepository.save(entity));
    }

    @Transactional
    public void excluir(UUID id) {
        UUID negocioId = mvpNegocioResolver.resolveOrThrow().getId();
        DespesaVariavelEntity entity = buscar(id, negocioId);
        despesaVariavelJpaRepository.delete(entity);
    }

    private DespesaVariavelEntity buscar(UUID id, UUID negocioId) {
        return despesaVariavelJpaRepository.findByIdAndNegocio_Id(id, negocioId)
                .orElseThrow(() -> new BusinessException(
                        "RECURSO_NAO_ENCONTRADO",
                        "Despesa variável não encontrada.",
                        HttpStatus.NOT_FOUND
                ));
    }

    private record Periodo(LocalDate inicio, LocalDate fim) {
    }

    private Periodo resolverPeriodoListagem(String mes, LocalDate dataInicio, LocalDate dataFim) {
        boolean temMes = mes != null && !mes.isBlank();
        boolean temInicio = dataInicio != null;
        boolean temFim = dataFim != null;

        if (temInicio ^ temFim) {
            throw new BusinessException(
                    "VAL_ERRO_VALIDACAO",
                    "Informe dataInicio e dataFim juntos para filtrar por intervalo.",
                    HttpStatus.BAD_REQUEST
            );
        }

        if (temMes) {
            try {
                YearMonth ym = YearMonth.parse(mes.trim(), MES_FORMATTER);
                return new Periodo(ym.atDay(1), ym.atEndOfMonth());
            } catch (DateTimeParseException e) {
                throw new BusinessException(
                        "VAL_ERRO_VALIDACAO",
                        "Parâmetro mes deve estar no formato yyyy-MM (ex.: 2026-05).",
                        HttpStatus.BAD_REQUEST
                );
            }
        }

        if (temInicio) {
            if (dataInicio.isAfter(dataFim)) {
                throw new BusinessException(
                        "VAL_ERRO_VALIDACAO",
                        "dataInicio não pode ser posterior a dataFim.",
                        HttpStatus.BAD_REQUEST
                );
            }
            return new Periodo(dataInicio, dataFim);
        }

        YearMonth atual = YearMonth.now();
        return new Periodo(atual.atDay(1), atual.atEndOfMonth());
    }

    private static String validarDescricao(String descricao) {
        if (descricao == null || descricao.trim().isEmpty()) {
            throw new BusinessException(
                    "DESP_DESCRICAO_OBRIGATORIA",
                    "Descrição da despesa é obrigatória.",
                    HttpStatus.BAD_REQUEST
            );
        }
        return descricao.trim();
    }

    private static void validarDataCompetencia(LocalDate dataCompetencia) {
        if (dataCompetencia == null) {
            throw new BusinessException(
                    "DESP_DATA_COMPETENCIA_OBRIGATORIA",
                    "Data de competência é obrigatória.",
                    HttpStatus.BAD_REQUEST
            );
        }
    }

    private static void validarValor(BigDecimal valor) {
        if (valor == null || valor.compareTo(BigDecimal.ZERO) <= 0) {
            throw new BusinessException(
                    "DESP_VALOR_INVALIDO",
                    "Valor deve ser maior que zero.",
                    HttpStatus.BAD_REQUEST
            );
        }
    }
}
