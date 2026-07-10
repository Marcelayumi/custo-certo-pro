package com.custocerto.application.service;

import com.custocerto.domain.model.TipoItemComposicao;
import com.custocerto.domain.model.TipoProdutoBanco;
import com.custocerto.exception.BusinessException;
import com.custocerto.infrastructure.persistence.entity.FichaTecnicaEntity;
import com.custocerto.infrastructure.persistence.entity.FichaTecnicaItemEntity;
import com.custocerto.infrastructure.persistence.entity.InsumoEntity;
import com.custocerto.infrastructure.persistence.entity.ProdutoEntity;
import com.custocerto.infrastructure.persistence.repository.FichaTecnicaItemJpaRepository;
import com.custocerto.infrastructure.persistence.repository.FichaTecnicaJpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/**
 * Calcula custos da composição com suporte a preparos aninhados.
 * Sempre resolve custos ao vivo para refletir alterações em preparos referenciados.
 */
@Component
public class FichaTecnicaComposicaoCostService {

    private final FichaTecnicaJpaRepository fichaTecnicaJpaRepository;
    private final FichaTecnicaItemJpaRepository fichaTecnicaItemJpaRepository;
    private final TechnicalSheetCostCalculator technicalSheetCostCalculator;

    public FichaTecnicaComposicaoCostService(
            FichaTecnicaJpaRepository fichaTecnicaJpaRepository,
            FichaTecnicaItemJpaRepository fichaTecnicaItemJpaRepository,
            TechnicalSheetCostCalculator technicalSheetCostCalculator
    ) {
        this.fichaTecnicaJpaRepository = fichaTecnicaJpaRepository;
        this.fichaTecnicaItemJpaRepository = fichaTecnicaItemJpaRepository;
        this.technicalSheetCostCalculator = technicalSheetCostCalculator;
    }

    public BigDecimal calcularCustoTotalMateriais(FichaTecnicaEntity ficha, UUID negocioId) {
        return calcularCustoTotalMateriais(ficha.getId(), negocioId, new HashSet<>());
    }

    public BigDecimal calcularCustoTotalMateriais(UUID fichaId, UUID negocioId) {
        return calcularCustoTotalMateriais(fichaId, negocioId, new HashSet<>());
    }

    private BigDecimal calcularCustoTotalMateriais(UUID fichaId, UUID negocioId, Set<UUID> preparosEmResolucao) {
        List<FichaTecnicaItemEntity> itens =
                fichaTecnicaItemJpaRepository.findAllByFichaTecnica_IdOrderByOrdemAsc(fichaId);
        BigDecimal total = BigDecimal.ZERO;
        for (FichaTecnicaItemEntity item : itens) {
            total = total.add(custoLinhaAoVivo(item, negocioId, preparosEmResolucao));
        }
        return total;
    }

    public BigDecimal custoLinhaAoVivo(FichaTecnicaItemEntity item, UUID negocioId) {
        return custoLinhaAoVivo(item, negocioId, new HashSet<>());
    }

    public BigDecimal custoLinhaAoVivo(FichaTecnicaItemEntity item, UUID negocioId, Set<UUID> preparosEmResolucao) {
        if (item.getTipoItem() == TipoItemComposicao.PREPARO) {
            ProdutoEntity preparo = item.getPreparoProduto();
            if (preparo == null) {
                throw new BusinessException(
                        "FIC_PREPARO_INVALIDO",
                        "Linha de preparo sem referência válida.",
                        HttpStatus.BAD_REQUEST
                );
            }
            UUID preparoId = preparo.getId();
            if (preparosEmResolucao.contains(preparoId)) {
                throw new BusinessException(
                        "FIC_PREPARO_CICLO",
                        "Referência circular entre preparos detectada na composição.",
                        HttpStatus.BAD_REQUEST
                );
            }
            preparosEmResolucao.add(preparoId);
            FichaTecnicaEntity fichaPreparo = fichaTecnicaJpaRepository
                    .findByNegocio_IdAndProduto_Id(negocioId, preparoId)
                    .orElseThrow(() -> new BusinessException(
                            "FIC_PREPARO_SEM_FICHA",
                            "O preparo \"" + preparo.getNome() + "\" ainda não possui ficha técnica.",
                            HttpStatus.BAD_REQUEST
                    ));
            BigDecimal custoTotalPreparo = calcularCustoTotalMateriais(
                    fichaPreparo.getId(),
                    negocioId,
                    preparosEmResolucao
            );
            preparosEmResolucao.remove(preparoId);
            BigDecimal custoUnitarioPreparo = technicalSheetCostCalculator.custoUnitarioProducao(
                    custoTotalPreparo,
                    preparo.getRendimento()
            );
            return technicalSheetCostCalculator.custoLinha(custoUnitarioPreparo, item.getQuantidade());
        }

        InsumoEntity insumo = item.getInsumo();
        if (insumo == null) {
            throw new BusinessException(
                    "FIC_INSUMO_INVALIDO",
                    "Linha de insumo sem referência válida.",
                    HttpStatus.BAD_REQUEST
            );
        }
        return technicalSheetCostCalculator.custoLinha(insumo.getPrecoUnitarioCalculado(), item.getQuantidade());
    }

    public BigDecimal custoUnitarioPreparo(ProdutoEntity preparo, UUID negocioId) {
        if (preparo.getTipo() != TipoProdutoBanco.PREPARO) {
            throw new BusinessException(
                    "FIC_PREPARO_TIPO_INVALIDO",
                    "Produto informado não é um preparo.",
                    HttpStatus.BAD_REQUEST
            );
        }
        FichaTecnicaEntity ficha = fichaTecnicaJpaRepository
                .findByNegocio_IdAndProduto_Id(negocioId, preparo.getId())
                .orElseThrow(() -> new BusinessException(
                        "FIC_PREPARO_SEM_FICHA",
                        "O preparo \"" + preparo.getNome() + "\" ainda não possui ficha técnica.",
                        HttpStatus.BAD_REQUEST
                ));
        BigDecimal custoTotal = calcularCustoTotalMateriais(ficha, negocioId);
        return technicalSheetCostCalculator.custoUnitarioProducao(custoTotal, preparo.getRendimento());
    }
}
