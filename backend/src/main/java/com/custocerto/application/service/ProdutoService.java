package com.custocerto.application.service;

import com.custocerto.application.dto.ProdutoCreateRequest;
import com.custocerto.application.dto.ProdutoResponse;
import com.custocerto.application.dto.ProdutoUpdateRequest;
import com.custocerto.application.mapper.ProdutoMapper;
import com.custocerto.application.port.ProdutoFichaTecnicaVinculoPort;
import com.custocerto.domain.model.TipoProduto;
import com.custocerto.domain.model.TipoProdutoBanco;
import com.custocerto.domain.model.UnidadeMedida;
import com.custocerto.exception.BusinessException;
import com.custocerto.infrastructure.persistence.entity.NegocioEntity;
import com.custocerto.infrastructure.persistence.entity.ProdutoEntity;
import com.custocerto.infrastructure.persistence.repository.FichaTecnicaItemJpaRepository;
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
    private final FichaTecnicaItemJpaRepository fichaTecnicaItemJpaRepository;
    private final ProdutoMapper produtoMapper;
    private final ProdutoFichaTecnicaVinculoPort produtoFichaTecnicaVinculoPort;

    public ProdutoService(
            MvpNegocioResolver mvpNegocioResolver,
            ProdutoJpaRepository produtoJpaRepository,
            FichaTecnicaItemJpaRepository fichaTecnicaItemJpaRepository,
            ProdutoMapper produtoMapper,
            ProdutoFichaTecnicaVinculoPort produtoFichaTecnicaVinculoPort
    ) {
        this.mvpNegocioResolver = mvpNegocioResolver;
        this.produtoJpaRepository = produtoJpaRepository;
        this.fichaTecnicaItemJpaRepository = fichaTecnicaItemJpaRepository;
        this.produtoMapper = produtoMapper;
        this.produtoFichaTecnicaVinculoPort = produtoFichaTecnicaVinculoPort;
    }

    @Transactional
    public ProdutoResponse criar(ProdutoCreateRequest request) {
        NegocioEntity negocio = mvpNegocioResolver.resolveOrThrow();
        String nome = validarNome(request.nome());
        BigDecimal rendimento = resolverRendimento(request.tipo(), request.rendimento());
        UnidadeMedida unidadeRendimento = resolverUnidadeRendimento(request.tipo(), request.unidadeRendimento());
        TipoProdutoBanco tipoBanco = ProdutoMapper.toBanco(request.tipo(), rendimento);
        BigDecimal custoPersistido = resolverCustoCompraPersistido(request.tipo(), request.custoCompra());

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
                custoPersistido,
                unidadeRendimento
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

    @Transactional(readOnly = true)
    public List<UUID> listarProdutosDependentesDePreparo(UUID preparoProdutoId) {
        UUID negocioId = mvpNegocioResolver.resolveOrThrow().getId();
        buscarAtivo(preparoProdutoId, negocioId);
        return fichaTecnicaItemJpaRepository.findProdutoIdsDependentesDePreparo(preparoProdutoId, negocioId);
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
        UnidadeMedida unidadeRendimento = resolverUnidadeRendimento(request.tipo(), request.unidadeRendimento());
        TipoProdutoBanco tipoBanco = ProdutoMapper.toBanco(request.tipo(), request.rendimento());
        BigDecimal custoPersistido = resolverCustoCompraPersistido(request.tipo(), request.custoCompra());

        produtoMapper.applyUpdate(entity, nome, request, tipoBanco, custoPersistido, unidadeRendimento);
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

        if (produtoFichaTecnicaVinculoPort.preparoReferenciadoEmFichaTecnica(id, negocio.getId())) {
            throw new BusinessException(
                    "PRODUTO_VINCULO_PREPARO",
                    "Este preparo está sendo utilizado em outras fichas técnicas e não pode ser excluído.",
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

    private static BigDecimal resolverRendimento(TipoProduto tipo, BigDecimal rendimento) {
        BigDecimal valor = rendimento != null ? rendimento : BigDecimal.ONE;
        if (tipo == TipoProduto.PREPARO) {
            if (valor.compareTo(BigDecimal.ZERO) <= 0) {
                throw new BusinessException(
                        "VAL_ERRO_VALIDACAO",
                        "Rendimento do preparo deve ser maior que zero.",
                        HttpStatus.BAD_REQUEST
                );
            }
            return valor;
        }
        if (valor.compareTo(BigDecimal.ONE) < 0) {
            throw new BusinessException(
                    "VAL_ERRO_VALIDACAO",
                    "Rendimento deve ser maior ou igual a 1.",
                    HttpStatus.BAD_REQUEST
            );
        }
        return valor;
    }

    private static UnidadeMedida resolverUnidadeRendimento(TipoProduto tipo, UnidadeMedida unidadeRendimento) {
        if (tipo != TipoProduto.PREPARO) {
            return null;
        }
        if (unidadeRendimento == null) {
            throw new BusinessException(
                    "PRODUTO_UNIDADE_RENDIMENTO_OBRIGATORIA",
                    "Preparo exige unidade de rendimento (g, ml ou unidade).",
                    HttpStatus.BAD_REQUEST
            );
        }
        return unidadeRendimento;
    }

    /**
     * REVENDA: custo obrigatório e &gt; 0. PRODUCAO/PREPARO: custo deve ser ausente/null.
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
