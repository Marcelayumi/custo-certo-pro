package com.custocerto.application.service;

import com.custocerto.application.dto.ProdutoCreateRequest;
import com.custocerto.application.dto.ProdutoResponse;
import com.custocerto.application.dto.ProdutoUpdateRequest;
import com.custocerto.application.mapper.ProdutoMapper;
import com.custocerto.application.port.ProdutoFichaTecnicaVinculoPort;
import com.custocerto.domain.model.TipoProduto;
import com.custocerto.domain.model.TipoProdutoBanco;
import com.custocerto.exception.BusinessException;
import com.custocerto.infrastructure.persistence.entity.NegocioEntity;
import com.custocerto.infrastructure.persistence.entity.ProdutoEntity;
import com.custocerto.infrastructure.persistence.repository.ProdutoJpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class ProdutoService {

    private final MvpNegocioResolver mvpNegocioResolver;
    private final ProdutoJpaRepository produtoJpaRepository;
    private final ProdutoMapper produtoMapper;
    private final ProdutoFichaTecnicaVinculoPort produtoFichaTecnicaVinculoPort;

    public ProdutoService(
            MvpNegocioResolver mvpNegocioResolver,
            ProdutoJpaRepository produtoJpaRepository,
            ProdutoMapper produtoMapper,
            ProdutoFichaTecnicaVinculoPort produtoFichaTecnicaVinculoPort
    ) {
        this.mvpNegocioResolver = mvpNegocioResolver;
        this.produtoJpaRepository = produtoJpaRepository;
        this.produtoMapper = produtoMapper;
        this.produtoFichaTecnicaVinculoPort = produtoFichaTecnicaVinculoPort;
    }

    @Transactional
    public ProdutoResponse criar(ProdutoCreateRequest request) {
        NegocioEntity negocio = mvpNegocioResolver.resolveOrThrow();
        String nome = validarNome(request.nome());
        TipoProdutoBanco tipoBanco = ProdutoMapper.toBanco(request.tipo());
        BigDecimal custoPersistido = resolverCustoCompraPersistido(request.tipo(), request.custoCompra());

        BigDecimal rendimento = request.rendimento() != null ? request.rendimento() : BigDecimal.ONE;
        if (rendimento.compareTo(BigDecimal.ONE) < 0) {
            throw new BusinessException(
                    "VAL_ERRO_VALIDACAO",
                    "Rendimento deve ser maior ou igual a 1.",
                    HttpStatus.BAD_REQUEST
            );
        }

        int tempo = request.tempoProducaoMinutos() != null ? request.tempoProducaoMinutos() : 0;
        if (tempo < 0) {
            throw new BusinessException(
                    "VAL_ERRO_VALIDACAO",
                    "Tempo de produção não pode ser negativo.",
                    HttpStatus.BAD_REQUEST
            );
        }

        OffsetDateTime agora = OffsetDateTime.now();
        ProdutoEntity entity = produtoMapper.toNewEntity(
                nome,
                request,
                negocio,
                agora,
                UUID.randomUUID(),
                tipoBanco,
                rendimento,
                tempo,
                custoPersistido
        );
        return produtoMapper.toResponse(produtoJpaRepository.save(entity));
    }

    @Transactional(readOnly = true)
    public List<ProdutoResponse> listar() {
        UUID negocioId = mvpNegocioResolver.resolveOrThrow().getId();
        return produtoJpaRepository.findAllByNegocio_IdAndExcluidoEmIsNullOrderByNomeAsc(negocioId).stream()
                .map(produtoMapper::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public ProdutoResponse obterPorId(UUID id) {
        UUID negocioId = mvpNegocioResolver.resolveOrThrow().getId();
        ProdutoEntity entity = buscarAtivo(id, negocioId);
        return produtoMapper.toResponse(entity);
    }

    @Transactional
    public ProdutoResponse atualizar(UUID id, ProdutoUpdateRequest request) {
        NegocioEntity negocio = mvpNegocioResolver.resolveOrThrow();
        ProdutoEntity entity = buscarAtivo(id, negocio.getId());

        if (request.version() != null && !request.version().equals(entity.getVersion())) {
            throw new BusinessException(
                    "CONFLITO_VERSAO",
                    "Este produto foi alterado por outra sessão. Atualize a lista e tente novamente.",
                    HttpStatus.CONFLICT
            );
        }

        String nome = validarNome(request.nome());
        TipoProdutoBanco tipoBanco = ProdutoMapper.toBanco(request.tipo());
        BigDecimal custoPersistido = resolverCustoCompraPersistido(request.tipo(), request.custoCompra());

        produtoMapper.applyUpdate(entity, nome, request, tipoBanco, custoPersistido);
        entity.setAtualizadoEm(OffsetDateTime.now());

        return produtoMapper.toResponse(produtoJpaRepository.save(entity));
    }

    @Transactional
    public void excluir(UUID id) {
        NegocioEntity negocio = mvpNegocioResolver.resolveOrThrow();
        ProdutoEntity entity = buscarAtivo(id, negocio.getId());

        if (produtoFichaTecnicaVinculoPort.produtoPossuiFichaTecnica(id, negocio.getId())) {
            throw new BusinessException(
                    "PRODUTO_VINCULO_FICHA_TECNICA",
                    "Este produto possui ficha técnica e não pode ser excluído.",
                    HttpStatus.CONFLICT
            );
        }

        entity.setExcluidoEm(OffsetDateTime.now());
        entity.setAtualizadoEm(OffsetDateTime.now());
        produtoJpaRepository.save(entity);
    }

    private ProdutoEntity buscarAtivo(UUID id, UUID negocioId) {
        return produtoJpaRepository.findByIdAndNegocio_IdAndExcluidoEmIsNull(id, negocioId)
                .orElseThrow(() -> new BusinessException(
                        "RECURSO_NAO_ENCONTRADO",
                        "Produto não encontrado.",
                        HttpStatus.NOT_FOUND
                ));
    }

    private static String validarNome(String nome) {
        if (nome == null || nome.trim().isEmpty()) {
            throw new BusinessException(
                    "PRODUTO_NOME_OBRIGATORIO",
                    "Nome do produto é obrigatório.",
                    HttpStatus.BAD_REQUEST
            );
        }
        return nome.trim();
    }

    /**
     * REVENDA: custo obrigatório e &gt; 0. PRODUCAO: custo deve ser ausente/null.
     */
    private static BigDecimal resolverCustoCompraPersistido(TipoProduto tipo, BigDecimal custoCompra) {
        if (tipo == TipoProduto.REVENDA) {
            if (custoCompra == null) {
                throw new BusinessException(
                        "PRODUTO_CUSTO_COMPRA_OBRIGATORIO",
                        "Produto de revenda exige custo de compra maior que zero.",
                        HttpStatus.BAD_REQUEST
                );
            }
            if (custoCompra.compareTo(BigDecimal.ZERO) <= 0) {
                throw new BusinessException(
                        "PRODUTO_CUSTO_COMPRA_OBRIGATORIO",
                        "Produto de revenda exige custo de compra maior que zero.",
                        HttpStatus.BAD_REQUEST
                );
            }
            return custoCompra;
        }

        if (custoCompra != null) {
            throw new BusinessException(
                    "PRODUTO_CUSTO_COMPRA_INVALIDO",
                    "Produto de produção não deve ter custo de compra informado.",
                    HttpStatus.BAD_REQUEST
            );
        }
        return null;
    }
}
