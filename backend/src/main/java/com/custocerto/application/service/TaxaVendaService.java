package com.custocerto.application.service;

import com.custocerto.application.dto.TaxaVendaCreateRequest;
import com.custocerto.application.dto.TaxaVendaResponse;
import com.custocerto.application.dto.TaxaVendaUpdateRequest;
import com.custocerto.application.mapper.TaxaVendaMapper;
import com.custocerto.domain.model.TipoTaxaVenda;
import com.custocerto.exception.BusinessException;
import com.custocerto.infrastructure.persistence.entity.NegocioEntity;
import com.custocerto.infrastructure.persistence.entity.TaxaVendaEntity;
import com.custocerto.infrastructure.persistence.repository.TaxaVendaJpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class TaxaVendaService {

    private static final int VALOR_SCALE_MAX = 4;
    private static final BigDecimal PERCENTUAL_MAX = new BigDecimal("100");

    private final MvpNegocioResolver mvpNegocioResolver;
    private final TaxaVendaJpaRepository taxaVendaJpaRepository;
    private final TaxaVendaMapper taxaVendaMapper;

    public TaxaVendaService(
            MvpNegocioResolver mvpNegocioResolver,
            TaxaVendaJpaRepository taxaVendaJpaRepository,
            TaxaVendaMapper taxaVendaMapper
    ) {
        this.mvpNegocioResolver = mvpNegocioResolver;
        this.taxaVendaJpaRepository = taxaVendaJpaRepository;
        this.taxaVendaMapper = taxaVendaMapper;
    }

    @Transactional
    public TaxaVendaResponse criar(TaxaVendaCreateRequest request) {
        NegocioEntity negocio = mvpNegocioResolver.resolveOrThrow();
        String nome = validarNome(request.nome());
        validarValor(request.tipo(), request.valor());

        boolean ativa = request.ativa() == null || request.ativa();
        OffsetDateTime agora = OffsetDateTime.now();
        TaxaVendaEntity entity = taxaVendaMapper.toNewEntity(
                nome,
                request,
                negocio,
                agora,
                UUID.randomUUID(),
                ativa
        );
        return taxaVendaMapper.toResponse(taxaVendaJpaRepository.save(entity));
    }

    @Transactional(readOnly = true)
    public List<TaxaVendaResponse> listar() {
        UUID negocioId = mvpNegocioResolver.resolveOrThrow().getId();
        return taxaVendaJpaRepository.findAllByNegocio_IdAndExcluidoEmIsNullOrderByNomeAsc(negocioId).stream()
                .map(taxaVendaMapper::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public TaxaVendaResponse obterPorId(UUID id) {
        UUID negocioId = mvpNegocioResolver.resolveOrThrow().getId();
        TaxaVendaEntity entity = buscarAtivo(id, negocioId);
        return taxaVendaMapper.toResponse(entity);
    }

    @Transactional
    public TaxaVendaResponse atualizar(UUID id, TaxaVendaUpdateRequest request) {
        NegocioEntity negocio = mvpNegocioResolver.resolveOrThrow();
        TaxaVendaEntity entity = buscarAtivo(id, negocio.getId());

        if (request.version() != null && !request.version().equals(entity.getVersion())) {
            throw new BusinessException(
                    "CONFLITO_VERSAO",
                    "Esta taxa de venda foi alterada por outra sessão. Atualize a lista e tente novamente.",
                    HttpStatus.CONFLICT
            );
        }

        String nome = validarNome(request.nome());
        validarValor(request.tipo(), request.valor());

        taxaVendaMapper.applyUpdate(entity, nome, request);
        entity.setAtualizadoEm(OffsetDateTime.now());

        return taxaVendaMapper.toResponse(taxaVendaJpaRepository.save(entity));
    }

    @Transactional
    public void excluir(UUID id) {
        NegocioEntity negocio = mvpNegocioResolver.resolveOrThrow();
        TaxaVendaEntity entity = buscarAtivo(id, negocio.getId());
        entity.setExcluidoEm(OffsetDateTime.now());
        entity.setAtualizadoEm(OffsetDateTime.now());
        taxaVendaJpaRepository.save(entity);
    }

    private TaxaVendaEntity buscarAtivo(UUID id, UUID negocioId) {
        return taxaVendaJpaRepository.findByIdAndNegocio_IdAndExcluidoEmIsNull(id, negocioId)
                .orElseThrow(() -> new BusinessException(
                        "RECURSO_NAO_ENCONTRADO",
                        "Taxa de venda não encontrada.",
                        HttpStatus.NOT_FOUND
                ));
    }

    private static String validarNome(String nome) {
        if (nome == null || nome.trim().isEmpty()) {
            throw new BusinessException(
                    "TXV_NOME_OBRIGATORIO",
                    "Nome da taxa de venda é obrigatório.",
                    HttpStatus.BAD_REQUEST
            );
        }
        return nome.trim();
    }

    /**
     * Regras alinhadas a {@code chk_taxa_valor_nao_neg} e {@code chk_taxa_percentual} no PostgreSQL.
     */
    private static void validarValor(TipoTaxaVenda tipo, BigDecimal valor) {
        if (valor == null) {
            throw new BusinessException(
                    "VAL_ERRO_VALIDACAO",
                    "Valor é obrigatório.",
                    HttpStatus.BAD_REQUEST
            );
        }
        if (valor.signum() < 0) {
            throw new BusinessException(
                    "VAL_ERRO_VALIDACAO",
                    "Valor não pode ser negativo.",
                    HttpStatus.BAD_REQUEST
            );
        }
        if (valor.scale() > VALOR_SCALE_MAX) {
            if (tipo == TipoTaxaVenda.PERCENTUAL_SOBRE_PRECO) {
                throw new BusinessException(
                        "TXV_PERCENTUAL_INVALIDO",
                        "Percentual deve usar no máximo 4 casas decimais.",
                        HttpStatus.BAD_REQUEST
                );
            }
            throw new BusinessException(
                    "TXV_VALOR_FIXO_INVALIDO",
                    "Valor fixo deve usar no máximo 4 casas decimais.",
                    HttpStatus.BAD_REQUEST
            );
        }
        if (tipo == TipoTaxaVenda.PERCENTUAL_SOBRE_PRECO && valor.compareTo(PERCENTUAL_MAX) > 0) {
            throw new BusinessException(
                    "TXV_PERCENTUAL_INVALIDO",
                    "Percentual deve ser entre 0 e 100.",
                    HttpStatus.BAD_REQUEST
            );
        }
    }
}
