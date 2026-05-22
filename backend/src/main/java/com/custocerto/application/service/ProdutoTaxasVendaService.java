package com.custocerto.application.service;

import com.custocerto.application.dto.ProdutoTaxasVendaReplaceRequest;
import com.custocerto.application.dto.ProdutoTaxasVendaResponse;
import com.custocerto.exception.BusinessException;
import com.custocerto.infrastructure.persistence.entity.ProdutoTaxaVendaEntity;
import com.custocerto.infrastructure.persistence.entity.ProdutoTaxaVendaPk;
import com.custocerto.infrastructure.persistence.entity.TaxaVendaEntity;
import com.custocerto.infrastructure.persistence.repository.ProdutoJpaRepository;
import com.custocerto.infrastructure.persistence.repository.ProdutoTaxaVendaJpaRepository;
import com.custocerto.infrastructure.persistence.repository.TaxaVendaJpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class ProdutoTaxasVendaService {

    private final MvpNegocioResolver mvpNegocioResolver;
    private final ProdutoJpaRepository produtoJpaRepository;
    private final TaxaVendaJpaRepository taxaVendaJpaRepository;
    private final ProdutoTaxaVendaJpaRepository produtoTaxaVendaJpaRepository;

    public ProdutoTaxasVendaService(
            MvpNegocioResolver mvpNegocioResolver,
            ProdutoJpaRepository produtoJpaRepository,
            TaxaVendaJpaRepository taxaVendaJpaRepository,
            ProdutoTaxaVendaJpaRepository produtoTaxaVendaJpaRepository
    ) {
        this.mvpNegocioResolver = mvpNegocioResolver;
        this.produtoJpaRepository = produtoJpaRepository;
        this.taxaVendaJpaRepository = taxaVendaJpaRepository;
        this.produtoTaxaVendaJpaRepository = produtoTaxaVendaJpaRepository;
    }

    @Transactional(readOnly = true)
    public ProdutoTaxasVendaResponse listarTaxasDoProduto(UUID produtoId) {
        UUID negocioId = mvpNegocioResolver.resolveOrThrow().getId();
        assertProdutoDoNegocio(produtoId, negocioId);

        List<ProdutoTaxaVendaEntity> vinculos = produtoTaxaVendaJpaRepository
                .findAllByIdProdutoIdOrderByCriadoEmAsc(produtoId);

        List<ProdutoTaxasVendaResponse.Item> itens = vinculos.stream()
                .map(v -> {
                    UUID taxaId = v.getId().getTaxaVendaId();
                    TaxaVendaEntity taxa = taxaVendaJpaRepository.findByIdAndNegocio_IdAndExcluidoEmIsNull(taxaId, negocioId)
                            .orElseThrow(() -> new BusinessException(
                                    "RECURSO_NAO_ENCONTRADO",
                                    "Taxa de venda vinculada não foi encontrada.",
                                    HttpStatus.NOT_FOUND
                            ));
                    return new ProdutoTaxasVendaResponse.Item(
                            taxa.getId(),
                            taxa.getNome(),
                            taxa.getTipo(),
                            taxa.getValor(),
                            taxa.isAtiva()
                    );
                })
                .toList();

        return new ProdutoTaxasVendaResponse(produtoId, itens);
    }

    @Transactional
    public ProdutoTaxasVendaResponse substituirTaxasDoProduto(UUID produtoId, ProdutoTaxasVendaReplaceRequest request) {
        UUID negocioId = mvpNegocioResolver.resolveOrThrow().getId();
        assertProdutoDoNegocio(produtoId, negocioId);

        List<UUID> ids = request.taxaVendaIds();
        long distinct = ids.stream().distinct().count();
        if (distinct != ids.size()) {
            throw new BusinessException(
                    "PRO_VINCULO_TAXA_DUPLICADO",
                    "A lista de taxas contém identificadores repetidos.",
                    HttpStatus.BAD_REQUEST
            );
        }

        for (UUID taxaId : ids) {
            TaxaVendaEntity taxa = taxaVendaJpaRepository.findByIdAndNegocio_IdAndExcluidoEmIsNull(taxaId, negocioId)
                    .orElseThrow(() -> new BusinessException(
                            "RECURSO_NAO_ENCONTRADO",
                            "Taxa de venda não encontrada.",
                            HttpStatus.NOT_FOUND
                    ));
            if (!taxa.isAtiva()) {
                throw new BusinessException(
                        "TXV_TAXA_INATIVA",
                        "Não é possível vincular taxa de venda inativa ao produto.",
                        HttpStatus.BAD_REQUEST
                );
            }
        }

        produtoTaxaVendaJpaRepository.deleteByIdProdutoId(produtoId);

        OffsetDateTime agora = OffsetDateTime.now();
        List<ProdutoTaxaVendaEntity> novos = ids.stream()
                .map(taxaId -> {
                    ProdutoTaxaVendaEntity row = new ProdutoTaxaVendaEntity();
                    row.setId(new ProdutoTaxaVendaPk(produtoId, taxaId));
                    row.setNegocioId(negocioId);
                    row.setCriadoEm(agora);
                    return row;
                })
                .toList();
        produtoTaxaVendaJpaRepository.saveAll(novos);

        return listarTaxasDoProduto(produtoId);
    }

    private void assertProdutoDoNegocio(UUID produtoId, UUID negocioId) {
        produtoJpaRepository.findByIdAndNegocio_IdAndExcluidoEmIsNull(produtoId, negocioId)
                .orElseThrow(() -> new BusinessException(
                        "RECURSO_NAO_ENCONTRADO",
                        "Produto não encontrado.",
                        HttpStatus.NOT_FOUND
                ));
    }
}
