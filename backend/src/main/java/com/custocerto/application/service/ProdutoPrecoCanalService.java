package com.custocerto.application.service;

import com.custocerto.application.dto.ProdutoPrecoCanalItemResponse;
import com.custocerto.application.dto.ProdutoPrecoCanalSalvarRequest;
import com.custocerto.application.dto.ProdutoPrecosCanalResponse;
import com.custocerto.application.mapper.ProdutoPrecoCanalMapper;
import com.custocerto.exception.BusinessException;
import com.custocerto.infrastructure.persistence.entity.CanalVendaEntity;
import com.custocerto.infrastructure.persistence.entity.NegocioEntity;
import com.custocerto.infrastructure.persistence.entity.ProdutoEntity;
import com.custocerto.infrastructure.persistence.entity.ProdutoPrecoCanalEntity;
import com.custocerto.infrastructure.persistence.repository.CanalVendaJpaRepository;
import com.custocerto.infrastructure.persistence.repository.ProdutoJpaRepository;
import com.custocerto.infrastructure.persistence.repository.ProdutoPrecoCanalJpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class ProdutoPrecoCanalService {

    private static final int SCALE_MONETARIO = 4;

    private final MvpNegocioResolver mvpNegocioResolver;
    private final ProdutoJpaRepository produtoJpaRepository;
    private final CanalVendaJpaRepository canalVendaJpaRepository;
    private final ProdutoPrecoCanalJpaRepository produtoPrecoCanalJpaRepository;
    private final CanalVendaService canalVendaService;
    private final PrecoCanalCalculator precoCanalCalculator;
    private final ProdutoPrecoCanalMapper produtoPrecoCanalMapper;

    public ProdutoPrecoCanalService(
            MvpNegocioResolver mvpNegocioResolver,
            ProdutoJpaRepository produtoJpaRepository,
            CanalVendaJpaRepository canalVendaJpaRepository,
            ProdutoPrecoCanalJpaRepository produtoPrecoCanalJpaRepository,
            CanalVendaService canalVendaService,
            PrecoCanalCalculator precoCanalCalculator,
            ProdutoPrecoCanalMapper produtoPrecoCanalMapper
    ) {
        this.mvpNegocioResolver = mvpNegocioResolver;
        this.produtoJpaRepository = produtoJpaRepository;
        this.canalVendaJpaRepository = canalVendaJpaRepository;
        this.produtoPrecoCanalJpaRepository = produtoPrecoCanalJpaRepository;
        this.canalVendaService = canalVendaService;
        this.precoCanalCalculator = precoCanalCalculator;
        this.produtoPrecoCanalMapper = produtoPrecoCanalMapper;
    }

    @Transactional
    public ProdutoPrecosCanalResponse listarPorProduto(UUID produtoId, BigDecimal precoBaseInformado) {
        NegocioEntity negocio = mvpNegocioResolver.resolveOrThrow();
        UUID negocioId = negocio.getId();
        ProdutoEntity produto = buscarProduto(produtoId, negocioId);

        canalVendaService.listarGarantindoPadroes();

        BigDecimal precoBase = resolverPrecoBase(produto, precoBaseInformado);

        List<CanalVendaEntity> canais = canalVendaJpaRepository
                .findAllByNegocio_IdAndExcluidoEmIsNullOrderByNomeAsc(negocioId);

        Map<UUID, ProdutoPrecoCanalEntity> precosPorCanal = produtoPrecoCanalJpaRepository
                .findAllByProduto_IdAndNegocio_IdAndExcluidoEmIsNullOrderByCanalVenda_NomeAsc(produtoId, negocioId)
                .stream()
                .collect(Collectors.toMap(p -> p.getCanalVenda().getId(), Function.identity()));

        List<ProdutoPrecoCanalItemResponse> itens = canais.stream()
                .filter(CanalVendaEntity::isAtivo)
                .map(canal -> {
                    BigDecimal sugerido = precoCanalCalculator.calcularPrecoSugerido(
                            precoBase,
                            canal.getTaxaPercentual(),
                            canal.getTaxaFixa()
                    );
                    return produtoPrecoCanalMapper.toItemResponse(
                            canal,
                            precosPorCanal.get(canal.getId()),
                            sugerido
                    );
                })
                .toList();

        return new ProdutoPrecosCanalResponse(produtoId, precoBase, itens);
    }

    @Transactional
    public ProdutoPrecoCanalItemResponse salvar(
            UUID produtoId,
            UUID canalVendaId,
            ProdutoPrecoCanalSalvarRequest request
    ) {
        NegocioEntity negocio = mvpNegocioResolver.resolveOrThrow();
        UUID negocioId = negocio.getId();
        ProdutoEntity produto = buscarProduto(produtoId, negocioId);
        CanalVendaEntity canal = canalVendaService.buscarAtivoEntity(canalVendaId, negocioId);

        if (!canal.isAtivo()) {
            throw new BusinessException(
                    "CANAL_INATIVO",
                    "Não é possível salvar preço para canal inativo.",
                    HttpStatus.BAD_REQUEST
            );
        }

        BigDecimal precoBase = resolverPrecoBase(produto, request.precoBase());
        if (precoBase.signum() <= 0) {
            throw new BusinessException(
                    "CANAL_PRECO_BASE_INVALIDO",
                    "Defina o preço base do produto antes de salvar preços por canal.",
                    HttpStatus.BAD_REQUEST
            );
        }

        BigDecimal precoSugerido = precoCanalCalculator.calcularPrecoSugerido(
                precoBase,
                canal.getTaxaPercentual(),
                canal.getTaxaFixa()
        );

        OffsetDateTime agora = OffsetDateTime.now();
        ProdutoPrecoCanalEntity entity = produtoPrecoCanalJpaRepository
                .findByProduto_IdAndCanalVenda_IdAndNegocio_IdAndExcluidoEmIsNull(produtoId, canalVendaId, negocioId)
                .orElse(null);

        if (request.precoPersonalizado() == null || request.precoPersonalizado().signum() <= 0) {
            if (entity != null) {
                entity.setExcluidoEm(agora);
                entity.setAtualizadoEm(agora);
                produtoPrecoCanalJpaRepository.save(entity);
            }
            return produtoPrecoCanalMapper.toItemResponse(canal, null, precoSugerido);
        }

        BigDecimal precoSalvo = request.precoPersonalizado();
        precoCanalCalculator.validarPrecoSalvo(precoSalvo);

        if (entity == null) {
            entity = new ProdutoPrecoCanalEntity();
            entity.setId(UUID.randomUUID());
            entity.setNegocio(negocio);
            entity.setProduto(produto);
            entity.setCanalVenda(canal);
            entity.setExcluidoEm(null);
            entity.setCriadoEm(agora);
        } else if (request.version() != null && !request.version().equals(entity.getVersion())) {
            throw new BusinessException(
                    "CONFLITO_VERSAO",
                    "Este preço de canal foi alterado por outra sessão. Atualize a lista e tente novamente.",
                    HttpStatus.CONFLICT
            );
        }

        entity.setPrecoBaseReferencia(precoBase);
        entity.setPrecoSugerido(precoSugerido);
        entity.setPrecoSalvo(precoSalvo);
        entity.setUltimoReajusteEm(agora);
        entity.setAtualizadoEm(agora);

        ProdutoPrecoCanalEntity salvo = produtoPrecoCanalJpaRepository.save(entity);
        return produtoPrecoCanalMapper.toItemResponse(canal, salvo, precoSugerido);
    }

    private ProdutoEntity buscarProduto(UUID produtoId, UUID negocioId) {
        return produtoJpaRepository.findByIdAndNegocio_IdAndExcluidoEmIsNull(produtoId, negocioId)
                .orElseThrow(() -> new BusinessException(
                        "RECURSO_NAO_ENCONTRADO",
                        "Produto não encontrado.",
                        HttpStatus.NOT_FOUND
                ));
    }

    private BigDecimal resolverPrecoBase(ProdutoEntity produto, BigDecimal precoBaseInformado) {
        if (precoBaseInformado != null && precoBaseInformado.signum() > 0) {
            return normalizarPrecoMonetario(precoBaseInformado);
        }
        BigDecimal precoCadastrado = produto.getPrecoVenda();
        return precoCadastrado == null ? BigDecimal.ZERO : normalizarPrecoMonetario(precoCadastrado);
    }

    /**
     * Valores calculados no frontend (IEEE-754) podem chegar com escala &gt; 4;
     * normalizamos antes do cálculo em vez de rejeitar a requisição.
     */
    private static BigDecimal normalizarPrecoMonetario(BigDecimal valor) {
        return valor.setScale(SCALE_MONETARIO, RoundingMode.HALF_UP);
    }
}
