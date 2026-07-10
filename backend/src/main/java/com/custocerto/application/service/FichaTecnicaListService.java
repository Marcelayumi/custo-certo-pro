package com.custocerto.application.service;

import com.custocerto.application.dto.FichaTecnicaListItemResponse;
import com.custocerto.infrastructure.persistence.entity.FichaTecnicaEntity;
import com.custocerto.infrastructure.persistence.entity.ProdutoEntity;
import com.custocerto.infrastructure.persistence.repository.FichaTecnicaItemJpaRepository;
import com.custocerto.infrastructure.persistence.repository.FichaTecnicaItemStatsProjection;
import com.custocerto.infrastructure.persistence.repository.FichaTecnicaJpaRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class FichaTecnicaListService {

    private final MvpNegocioResolver mvpNegocioResolver;
    private final FichaTecnicaJpaRepository fichaTecnicaJpaRepository;
    private final FichaTecnicaItemJpaRepository fichaTecnicaItemJpaRepository;
    private final TechnicalSheetCostCalculator technicalSheetCostCalculator;
    private final FichaTecnicaComposicaoCostService composicaoCostService;

    public FichaTecnicaListService(
            MvpNegocioResolver mvpNegocioResolver,
            FichaTecnicaJpaRepository fichaTecnicaJpaRepository,
            FichaTecnicaItemJpaRepository fichaTecnicaItemJpaRepository,
            TechnicalSheetCostCalculator technicalSheetCostCalculator,
            FichaTecnicaComposicaoCostService composicaoCostService
    ) {
        this.mvpNegocioResolver = mvpNegocioResolver;
        this.fichaTecnicaJpaRepository = fichaTecnicaJpaRepository;
        this.fichaTecnicaItemJpaRepository = fichaTecnicaItemJpaRepository;
        this.technicalSheetCostCalculator = technicalSheetCostCalculator;
        this.composicaoCostService = composicaoCostService;
    }

    @Transactional(readOnly = true)
    public List<FichaTecnicaListItemResponse> listar() {
        UUID negocioId = mvpNegocioResolver.resolveOrThrow().getId();
        List<FichaTecnicaEntity> fichas =
                fichaTecnicaJpaRepository.findAllByNegocio_IdWithProdutoOrderByProdutoNomeAsc(negocioId);

        Map<UUID, FichaTecnicaItemStatsProjection> statsPorFicha =
                fichaTecnicaItemJpaRepository.aggregateStatsByNegocio(negocioId).stream()
                        .collect(Collectors.toMap(FichaTecnicaItemStatsProjection::getFichaTecnicaId, s -> s));

        return fichas.stream()
                .map(f -> toListItem(f, statsPorFicha.get(f.getId()), negocioId))
                .toList();
    }

    private FichaTecnicaListItemResponse toListItem(
            FichaTecnicaEntity ficha,
            FichaTecnicaItemStatsProjection stats,
            UUID negocioId
    ) {
        ProdutoEntity produto = ficha.getProduto();
        long quantidadeItens = stats != null ? stats.getQuantidadeItens() : 0L;
        boolean possuiEmbalagem = stats != null && stats.getQuantidadeEmbalagem() > 0L;
        BigDecimal custoTotal = composicaoCostService.calcularCustoTotalMateriais(ficha, negocioId);
        BigDecimal custoUnitario = technicalSheetCostCalculator.custoUnitarioProducao(
                custoTotal,
                produto.getRendimento()
        );

        return new FichaTecnicaListItemResponse(
                produto.getId(),
                produto.getNome(),
                ficha.getRevisaoAtual(),
                custoTotal,
                custoUnitario,
                quantidadeItens,
                possuiEmbalagem,
                ficha.getAtualizadoEm()
        );
    }
}
