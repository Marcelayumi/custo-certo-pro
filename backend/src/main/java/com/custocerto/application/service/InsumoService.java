package com.custocerto.application.service;

import com.custocerto.application.dto.InsumoCreateRequest;
import com.custocerto.application.dto.InsumoResponse;
import com.custocerto.application.dto.InsumoUpdateRequest;
import com.custocerto.application.mapper.InsumoMapper;
import com.custocerto.application.port.InsumoFichaTecnicaVinculoPort;
import com.custocerto.exception.BusinessException;
import com.custocerto.infrastructure.persistence.entity.InsumoEntity;
import com.custocerto.infrastructure.persistence.entity.NegocioEntity;
import com.custocerto.infrastructure.persistence.repository.FichaTecnicaItemJpaRepository;
import com.custocerto.infrastructure.persistence.repository.InsumoJpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class InsumoService {

    private final MvpNegocioResolver mvpNegocioResolver;
    private final InsumoJpaRepository insumoJpaRepository;
    private final FichaTecnicaItemJpaRepository fichaTecnicaItemJpaRepository;
    private final InsumoMapper insumoMapper;
    private final PrecoUnitarioInsumoCalculator precoUnitarioInsumoCalculator;
    private final InsumoFichaTecnicaVinculoPort insumoFichaTecnicaVinculoPort;

    public InsumoService(
            MvpNegocioResolver mvpNegocioResolver,
            InsumoJpaRepository insumoJpaRepository,
            FichaTecnicaItemJpaRepository fichaTecnicaItemJpaRepository,
            InsumoMapper insumoMapper,
            PrecoUnitarioInsumoCalculator precoUnitarioInsumoCalculator,
            InsumoFichaTecnicaVinculoPort insumoFichaTecnicaVinculoPort
    ) {
        this.mvpNegocioResolver = mvpNegocioResolver;
        this.insumoJpaRepository = insumoJpaRepository;
        this.fichaTecnicaItemJpaRepository = fichaTecnicaItemJpaRepository;
        this.insumoMapper = insumoMapper;
        this.precoUnitarioInsumoCalculator = precoUnitarioInsumoCalculator;
        this.insumoFichaTecnicaVinculoPort = insumoFichaTecnicaVinculoPort;
    }

    @Transactional
    public InsumoResponse criar(InsumoCreateRequest request) {
        NegocioEntity negocio = mvpNegocioResolver.resolveOrThrow();
        String nome = validarNome(request.nome());
        validarQuantidadeLote(request.quantidadeLote());

        BigDecimal precoUnitario = precoUnitarioInsumoCalculator.calcular(request.precoLote(), request.quantidadeLote());
        OffsetDateTime agora = OffsetDateTime.now();
        InsumoEntity entity = insumoMapper.toNewEntity(
                nome,
                request,
                negocio,
                agora,
                UUID.randomUUID(),
                precoUnitario
        );
        return insumoMapper.toResponse(insumoJpaRepository.save(entity));
    }

    @Transactional(readOnly = true)
    public List<InsumoResponse> listar() {
        UUID negocioId = mvpNegocioResolver.resolveOrThrow().getId();
        return insumoJpaRepository.findAllByNegocio_IdAndExcluidoEmIsNullOrderByNomeAsc(negocioId).stream()
                .map(insumoMapper::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public InsumoResponse obterPorId(UUID id) {
        UUID negocioId = mvpNegocioResolver.resolveOrThrow().getId();
        InsumoEntity entity = buscarAtivo(id, negocioId);
        return insumoMapper.toResponse(entity);
    }

    @Transactional(readOnly = true)
    public List<UUID> listarProdutosDependentes(UUID insumoId) {
        UUID negocioId = mvpNegocioResolver.resolveOrThrow().getId();
        buscarAtivo(insumoId, negocioId);
        return fichaTecnicaItemJpaRepository.findProdutoIdsDependentesDeInsumo(insumoId, negocioId);
    }

    @Transactional
    public InsumoResponse atualizar(UUID id, InsumoUpdateRequest request) {
        NegocioEntity negocio = mvpNegocioResolver.resolveOrThrow();
        InsumoEntity entity = buscarAtivo(id, negocio.getId());

        if (request.version() != null && !request.version().equals(entity.getVersion())) {
            throw new BusinessException(
                    "CONFLITO_VERSAO",
                    "Este insumo foi alterado por outra sessão. Atualize a lista e tente novamente.",
                    HttpStatus.CONFLICT
            );
        }

        String nome = validarNome(request.nome());
        validarQuantidadeLote(request.quantidadeLote());

        BigDecimal precoUnitario = precoUnitarioInsumoCalculator.calcular(request.precoLote(), request.quantidadeLote());
        insumoMapper.applyUpdate(entity, nome, request, precoUnitario);
        entity.setAtualizadoEm(OffsetDateTime.now());

        return insumoMapper.toResponse(insumoJpaRepository.save(entity));
    }

    @Transactional
    public void excluir(UUID id) {
        NegocioEntity negocio = mvpNegocioResolver.resolveOrThrow();
        InsumoEntity entity = buscarAtivo(id, negocio.getId());

        if (insumoFichaTecnicaVinculoPort.insumoReferenciadoEmFichaTecnicaAtiva(id, negocio.getId())) {
            int qtdFichas = fichaTecnicaItemJpaRepository
                    .findProdutoIdsDependentesDeInsumo(id, negocio.getId())
                    .size();
            String detalhe = qtdFichas <= 0
                    ? "Este ingrediente está vinculado a uma ficha técnica e não pode ser excluído."
                    : qtdFichas == 1
                    ? "Este ingrediente não pode ser excluído porque está sendo utilizado em 1 ficha técnica."
                    : "Este ingrediente não pode ser excluído porque está sendo utilizado em "
                            + qtdFichas
                            + " fichas técnicas.";
            throw new BusinessException(
                    "INS_VINCULO_FICHA_TECNICA",
                    detalhe,
                    HttpStatus.CONFLICT
            );
        }

        entity.setExcluidoEm(OffsetDateTime.now());
        entity.setAtualizadoEm(OffsetDateTime.now());
        insumoJpaRepository.save(entity);
    }

    private InsumoEntity buscarAtivo(UUID id, UUID negocioId) {
        return insumoJpaRepository.findByIdAndNegocio_IdAndExcluidoEmIsNull(id, negocioId)
                .orElseThrow(() -> new BusinessException(
                        "RECURSO_NAO_ENCONTRADO",
                        "Insumo não encontrado.",
                        HttpStatus.NOT_FOUND
                ));
    }

    private static String validarNome(String nome) {
        if (nome == null || nome.trim().isEmpty()) {
            throw new BusinessException(
                    "INS_NOME_OBRIGATORIO",
                    "Nome do insumo é obrigatório.",
                    HttpStatus.BAD_REQUEST
            );
        }
        return nome.trim();
    }

    private static void validarQuantidadeLote(BigDecimal quantidadeLote) {
        if (quantidadeLote == null || quantidadeLote.compareTo(BigDecimal.ZERO) <= 0) {
            throw new BusinessException(
                    "INS_QUANTIDADE_LOTE_INVALIDA",
                    "Quantidade do lote deve ser maior que zero.",
                    HttpStatus.BAD_REQUEST
            );
        }
    }
}
