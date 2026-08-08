package com.custocerto.application.service;

import com.custocerto.application.dto.CanalVendaCreateRequest;
import com.custocerto.application.dto.CanalVendaResponse;
import com.custocerto.application.dto.CanalVendaUpdateRequest;
import com.custocerto.application.mapper.CanalVendaMapper;
import com.custocerto.domain.model.TipoCanalVenda;
import com.custocerto.exception.BusinessException;
import com.custocerto.infrastructure.persistence.entity.CanalVendaEntity;
import com.custocerto.infrastructure.persistence.entity.NegocioEntity;
import com.custocerto.infrastructure.persistence.entity.ProdutoPrecoCanalEntity;
import com.custocerto.infrastructure.persistence.repository.CanalVendaJpaRepository;
import com.custocerto.infrastructure.persistence.repository.ProdutoPrecoCanalJpaRepository;
import jakarta.persistence.EntityManager;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class CanalVendaService {

    private record CanalPadrao(TipoCanalVenda tipo, String nome, BigDecimal taxaPercentual, BigDecimal taxaFixa) {}

    private static final List<CanalPadrao> CANAIS_PADRAO = List.of(
            new CanalPadrao(TipoCanalVenda.IFOOD, "iFood", new BigDecimal("18.0000"), new BigDecimal("1.5000")),
            new CanalPadrao(TipoCanalVenda.DELIVERY, "Delivery", BigDecimal.ZERO, BigDecimal.ZERO),
            new CanalPadrao(TipoCanalVenda.OUTRO, "Cartão de Crédito", BigDecimal.ZERO, BigDecimal.ZERO),
            new CanalPadrao(TipoCanalVenda.OUTRO, "Cartão de Débito", BigDecimal.ZERO, BigDecimal.ZERO)
    );

    private final MvpNegocioResolver mvpNegocioResolver;
    private final CanalVendaJpaRepository canalVendaJpaRepository;
    private final ProdutoPrecoCanalJpaRepository produtoPrecoCanalJpaRepository;
    private final CanalVendaMapper canalVendaMapper;
    private final PrecoCanalCalculator precoCanalCalculator;
    private final EntityManager entityManager;

    public CanalVendaService(
            MvpNegocioResolver mvpNegocioResolver,
            CanalVendaJpaRepository canalVendaJpaRepository,
            ProdutoPrecoCanalJpaRepository produtoPrecoCanalJpaRepository,
            CanalVendaMapper canalVendaMapper,
            PrecoCanalCalculator precoCanalCalculator,
            EntityManager entityManager
    ) {
        this.mvpNegocioResolver = mvpNegocioResolver;
        this.canalVendaJpaRepository = canalVendaJpaRepository;
        this.produtoPrecoCanalJpaRepository = produtoPrecoCanalJpaRepository;
        this.canalVendaMapper = canalVendaMapper;
        this.precoCanalCalculator = precoCanalCalculator;
        this.entityManager = entityManager;
    }

    @Transactional
    public List<CanalVendaResponse> listarGarantindoPadroes() {
        NegocioEntity negocio = mvpNegocioResolver.resolveOrThrow();
        garantirCanaisPadrao(negocio);
        return listar();
    }

    @Transactional(readOnly = true)
    public List<CanalVendaResponse> listar() {
        UUID negocioId = mvpNegocioResolver.resolveOrThrow().getId();
        return canalVendaJpaRepository.findAllByNegocio_IdAndExcluidoEmIsNullOrderByNomeAsc(negocioId).stream()
                .map(canalVendaMapper::toResponse)
                .toList();
    }

    @Transactional
    public CanalVendaResponse criar(CanalVendaCreateRequest request) {
        NegocioEntity negocio = mvpNegocioResolver.resolveOrThrow();
        String nome = canalVendaMapper.resolverNome(request);
        BigDecimal taxaPercentual = request.taxaPercentual() == null ? BigDecimal.ZERO : request.taxaPercentual();
        BigDecimal taxaFixa = request.taxaFixa() == null ? BigDecimal.ZERO : request.taxaFixa();
        precoCanalCalculator.validarTaxaPercentual(taxaPercentual);
        precoCanalCalculator.validarTaxaFixa(taxaFixa);
        garantirNomeUnico(negocio.getId(), nome, null);

        boolean ativo = request.ativo() == null || request.ativo();
        OffsetDateTime agora = OffsetDateTime.now();
        CanalVendaEntity entity = canalVendaMapper.toNewEntity(
                nome,
                request.tipo(),
                taxaPercentual,
                taxaFixa,
                ativo,
                negocio,
                agora,
                UUID.randomUUID()
        );
        try {
            return canalVendaMapper.toResponse(canalVendaJpaRepository.saveAndFlush(entity));
        } catch (DataIntegrityViolationException ex) {
            throw nomeDuplicadoException();
        }
    }

    @Transactional
    public CanalVendaResponse atualizar(UUID id, CanalVendaUpdateRequest request) {
        NegocioEntity negocio = mvpNegocioResolver.resolveOrThrow();
        CanalVendaEntity entity = buscarAtivo(id, negocio.getId());

        if (request.version() != null && !request.version().equals(entity.getVersion())) {
            throw new BusinessException(
                    "CONFLITO_VERSAO",
                    "Este canal foi alterado por outra sessão. Atualize a lista e tente novamente.",
                    HttpStatus.CONFLICT
            );
        }

        String nome = canalVendaMapper.resolverNome(request);
        precoCanalCalculator.validarTaxaPercentual(request.taxaPercentual());
        precoCanalCalculator.validarTaxaFixa(request.taxaFixa());
        garantirNomeUnico(negocio.getId(), nome, entity.getId());

        canalVendaMapper.applyUpdate(
                entity,
                nome,
                request.tipo(),
                request.taxaPercentual(),
                request.taxaFixa(),
                request.ativo()
        );
        entity.setAtualizadoEm(OffsetDateTime.now());

        try {
            CanalVendaEntity salvo = canalVendaJpaRepository.saveAndFlush(entity);
            recalcularPrecosSugeridosPorCanal(salvo, negocio.getId());
            return canalVendaMapper.toResponse(salvo);
        } catch (DataIntegrityViolationException ex) {
            throw nomeDuplicadoException();
        }
    }

    @Transactional
    public void excluir(UUID id) {
        NegocioEntity negocio = mvpNegocioResolver.resolveOrThrow();
        CanalVendaEntity entity = buscarAtivo(id, negocio.getId());
        entity.setExcluidoEm(OffsetDateTime.now());
        entity.setAtualizadoEm(OffsetDateTime.now());
        canalVendaJpaRepository.save(entity);
    }

    CanalVendaEntity buscarAtivoEntity(UUID id, UUID negocioId) {
        return buscarAtivo(id, negocioId);
    }

    private CanalVendaEntity buscarAtivo(UUID id, UUID negocioId) {
        return canalVendaJpaRepository.findByIdAndNegocio_IdAndExcluidoEmIsNull(id, negocioId)
                .orElseThrow(() -> new BusinessException(
                        "RECURSO_NAO_ENCONTRADO",
                        "Canal de venda não encontrado.",
                        HttpStatus.NOT_FOUND
                ));
    }

    /**
     * Seed idempotente e serializado por negócio.
     * Cria cada canal padrão apenas se ainda não existir nome ativo equivalente.
     */
    private void garantirCanaisPadrao(NegocioEntity negocio) {
        UUID negocioId = negocio.getId();
        if (canalVendaJpaRepository.countByNegocio_IdAndExcluidoEmIsNull(negocioId) > 0) {
            return;
        }

        adquirirLockSeed(negocioId);

        if (canalVendaJpaRepository.countByNegocio_IdAndExcluidoEmIsNull(negocioId) > 0) {
            return;
        }

        OffsetDateTime agora = OffsetDateTime.now();
        for (CanalPadrao padrao : CANAIS_PADRAO) {
            garantirCanalPadrao(negocio, padrao, agora);
        }
    }

    private void adquirirLockSeed(UUID negocioId) {
        entityManager.createNativeQuery(
                        "SELECT pg_advisory_xact_lock(hashtext(CAST(:negocioId AS text)))"
                )
                .setParameter("negocioId", negocioId)
                .getSingleResult();
    }

    private void garantirCanalPadrao(NegocioEntity negocio, CanalPadrao padrao, OffsetDateTime agora) {
        if (canalVendaJpaRepository.existsByNegocio_IdAndNomeIgnoreCaseAndExcluidoEmIsNull(
                negocio.getId(),
                padrao.nome()
        )) {
            return;
        }
        try {
            CanalVendaEntity entity = canalVendaMapper.toNewEntity(
                    padrao.nome(),
                    padrao.tipo(),
                    padrao.taxaPercentual(),
                    padrao.taxaFixa(),
                    true,
                    negocio,
                    agora,
                    UUID.randomUUID()
            );
            canalVendaJpaRepository.saveAndFlush(entity);
        } catch (DataIntegrityViolationException ignored) {
            // Outra transação venceu a corrida; o índice único já garante a idempotência.
        }
    }

    private void garantirNomeUnico(UUID negocioId, String nome, UUID idAtual) {
        boolean duplicado = idAtual == null
                ? canalVendaJpaRepository.existsByNegocio_IdAndNomeIgnoreCaseAndExcluidoEmIsNull(negocioId, nome)
                : canalVendaJpaRepository.existsByNegocio_IdAndNomeIgnoreCaseAndExcluidoEmIsNullAndIdNot(
                        negocioId, nome, idAtual);
        if (duplicado) {
            throw nomeDuplicadoException();
        }
    }

    private static BusinessException nomeDuplicadoException() {
        return new BusinessException(
                "CANAL_NOME_DUPLICADO",
                "Já existe um canal ativo com este nome neste negócio.",
                HttpStatus.CONFLICT
        );
    }

    /**
     * Recalcula o preço sugerido de todos os produtos vinculados ao canal,
     * preservando o preço utilizado (precoSalvo) definido pelo usuário.
     */
    private void recalcularPrecosSugeridosPorCanal(CanalVendaEntity canal, UUID negocioId) {
        List<ProdutoPrecoCanalEntity> precos = produtoPrecoCanalJpaRepository
                .findAllByCanalVenda_IdAndNegocio_IdAndExcluidoEmIsNull(canal.getId(), negocioId);
        if (precos.isEmpty()) {
            return;
        }

        OffsetDateTime agora = OffsetDateTime.now();
        for (ProdutoPrecoCanalEntity preco : precos) {
            var produto = preco.getProduto();
            if (produto == null || produto.getPrecoVenda() == null || produto.getPrecoVenda().signum() <= 0) {
                continue;
            }
            BigDecimal precoBase = produto.getPrecoVenda();
            BigDecimal sugerido = precoCanalCalculator.calcularPrecoSugerido(
                    precoBase,
                    canal.getTaxaPercentual(),
                    canal.getTaxaFixa()
            );
            preco.setPrecoBaseReferencia(precoBase);
            preco.setPrecoSugerido(sugerido);
            preco.setAtualizadoEm(agora);
        }
        produtoPrecoCanalJpaRepository.saveAll(precos);
    }
}
