package com.custocerto.application.service;

import com.custocerto.application.dto.CustoFixoCreateRequest;
import com.custocerto.application.dto.CustoFixoResponse;
import com.custocerto.application.dto.CustoFixoUpdateRequest;
import com.custocerto.application.dto.RateioCustosFixosResponse;
import com.custocerto.application.mapper.CustoFixoMapper;
import com.custocerto.exception.BusinessException;
import com.custocerto.infrastructure.persistence.entity.CustoFixoEntity;
import com.custocerto.infrastructure.persistence.entity.NegocioEntity;
import com.custocerto.infrastructure.persistence.repository.ConfiguracaoNegocioJpaRepository;
import com.custocerto.infrastructure.persistence.repository.CustoFixoJpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class CustoFixoService {

    private static final BigDecimal PERCENTUAL_MIN = BigDecimal.ZERO;
    private static final BigDecimal PERCENTUAL_MAX = new BigDecimal("100");

    private final MvpNegocioResolver mvpNegocioResolver;
    private final CustoFixoJpaRepository custoFixoJpaRepository;
    private final ConfiguracaoNegocioJpaRepository configuracaoNegocioJpaRepository;
    private final CustoFixoMapper custoFixoMapper;
    private final FixedCostAllocationCalculator fixedCostAllocationCalculator;

    public CustoFixoService(
            MvpNegocioResolver mvpNegocioResolver,
            CustoFixoJpaRepository custoFixoJpaRepository,
            ConfiguracaoNegocioJpaRepository configuracaoNegocioJpaRepository,
            CustoFixoMapper custoFixoMapper,
            FixedCostAllocationCalculator fixedCostAllocationCalculator
    ) {
        this.mvpNegocioResolver = mvpNegocioResolver;
        this.custoFixoJpaRepository = custoFixoJpaRepository;
        this.configuracaoNegocioJpaRepository = configuracaoNegocioJpaRepository;
        this.custoFixoMapper = custoFixoMapper;
        this.fixedCostAllocationCalculator = fixedCostAllocationCalculator;
    }

    @Transactional
    public CustoFixoResponse criar(CustoFixoCreateRequest request) {
        NegocioEntity negocio = mvpNegocioResolver.resolveOrThrow();
        String nome = validarNome(request.nome());
        validarValorMensal(request.valorMensal());

        boolean compartilhado = Boolean.TRUE.equals(request.compartilhado());
        BigDecimal percentual = resolverPercentualNegocio(request.percentualNegocio());
        validarPercentualNegocio(percentual);

        boolean ativo = request.ativo() == null || request.ativo();
        OffsetDateTime agora = OffsetDateTime.now();

        CustoFixoEntity entity = custoFixoMapper.toNewEntity(
                nome,
                request,
                negocio,
                agora,
                UUID.randomUUID(),
                ativo,
                compartilhado,
                percentual
        );
        return custoFixoMapper.toResponse(custoFixoJpaRepository.save(entity));
    }

    @Transactional(readOnly = true)
    public List<CustoFixoResponse> listar() {
        UUID negocioId = mvpNegocioResolver.resolveOrThrow().getId();
        return custoFixoJpaRepository.findAllByNegocio_IdAndExcluidoEmIsNullOrderByNomeAsc(negocioId).stream()
                .map(custoFixoMapper::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public CustoFixoResponse obterPorId(UUID id) {
        UUID negocioId = mvpNegocioResolver.resolveOrThrow().getId();
        return custoFixoMapper.toResponse(buscarAtivo(id, negocioId));
    }

    @Transactional
    public CustoFixoResponse atualizar(UUID id, CustoFixoUpdateRequest request) {
        UUID negocioId = mvpNegocioResolver.resolveOrThrow().getId();
        CustoFixoEntity entity = buscarAtivo(id, negocioId);

        if (request.version() != null && !request.version().equals(entity.getVersion())) {
            throw new BusinessException(
                    "CONFLITO_VERSAO",
                    "Este custo fixo foi alterado por outra sessão. Atualize a lista e tente novamente.",
                    HttpStatus.CONFLICT
            );
        }

        String nome = validarNome(request.nome());
        validarValorMensal(request.valorMensal());
        validarPercentualNegocio(request.percentualNegocio());

        custoFixoMapper.applyUpdate(entity, nome, request);
        entity.setAtualizadoEm(OffsetDateTime.now());

        return custoFixoMapper.toResponse(custoFixoJpaRepository.save(entity));
    }

    @Transactional
    public void excluir(UUID id) {
        UUID negocioId = mvpNegocioResolver.resolveOrThrow().getId();
        CustoFixoEntity entity = buscarAtivo(id, negocioId);
        entity.setExcluidoEm(OffsetDateTime.now());
        entity.setAtualizadoEm(OffsetDateTime.now());
        custoFixoJpaRepository.save(entity);
    }

    @Transactional(readOnly = true)
    public RateioCustosFixosResponse calcularRateio() {
        UUID negocioId = mvpNegocioResolver.resolveOrThrow().getId();

        int volume = configuracaoNegocioJpaRepository.findByIdWithNegocio(negocioId)
                .orElseThrow(() -> new BusinessException(
                        "RECURSO_NAO_ENCONTRADO",
                        "Configuração do negócio não encontrada.",
                        HttpStatus.NOT_FOUND
                ))
                .getVolumeVendasMensalEstimado();

        List<CustoFixoEntity> custosAtivos = custoFixoJpaRepository
                .findAllByNegocio_IdAndExcluidoEmIsNullAndAtivoTrueOrderByNomeAsc(negocioId);

        return fixedCostAllocationCalculator.calcularRateio(custosAtivos, volume);
    }

    private CustoFixoEntity buscarAtivo(UUID id, UUID negocioId) {
        return custoFixoJpaRepository.findByIdAndNegocio_IdAndExcluidoEmIsNull(id, negocioId)
                .orElseThrow(() -> new BusinessException(
                        "RECURSO_NAO_ENCONTRADO",
                        "Custo fixo não encontrado.",
                        HttpStatus.NOT_FOUND
                ));
    }

    private static String validarNome(String nome) {
        if (nome == null || nome.trim().isEmpty()) {
            throw new BusinessException(
                    "CFX_NOME_OBRIGATORIO",
                    "Nome do custo fixo é obrigatório.",
                    HttpStatus.BAD_REQUEST
            );
        }
        return nome.trim();
    }

    private static void validarValorMensal(BigDecimal valorMensal) {
        if (valorMensal == null || valorMensal.signum() < 0) {
            throw new BusinessException(
                    "CFX_VALOR_INVALIDO",
                    "Valor mensal não pode ser negativo.",
                    HttpStatus.BAD_REQUEST
            );
        }
    }

    private static BigDecimal resolverPercentualNegocio(BigDecimal percentualNegocio) {
        return percentualNegocio != null ? percentualNegocio : PERCENTUAL_MAX;
    }

    private static void validarPercentualNegocio(BigDecimal percentualNegocio) {
        if (percentualNegocio == null
                || percentualNegocio.compareTo(PERCENTUAL_MIN) < 0
                || percentualNegocio.compareTo(PERCENTUAL_MAX) > 0) {
            throw new BusinessException(
                    "CFX_PERCENTUAL_NEGOCIO_INVALIDO",
                    "Percentual do negócio deve estar entre 0 e 100.",
                    HttpStatus.BAD_REQUEST
            );
        }
    }
}
