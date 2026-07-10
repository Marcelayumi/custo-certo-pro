package com.custocerto.application.service;

import com.custocerto.domain.model.TipoProdutoBanco;
import com.custocerto.exception.BusinessException;
import com.custocerto.infrastructure.persistence.entity.FichaTecnicaEntity;
import com.custocerto.infrastructure.persistence.entity.ProdutoEntity;
import com.custocerto.infrastructure.persistence.repository.FichaTecnicaJpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.UUID;

@Component
public class ProdutoCostResolver {

    private final FichaTecnicaJpaRepository fichaTecnicaJpaRepository;
    private final TechnicalSheetCostCalculator technicalSheetCostCalculator;
    private final FichaTecnicaComposicaoCostService composicaoCostService;

    public ProdutoCostResolver(
            FichaTecnicaJpaRepository fichaTecnicaJpaRepository,
            TechnicalSheetCostCalculator technicalSheetCostCalculator,
            FichaTecnicaComposicaoCostService composicaoCostService
    ) {
        this.fichaTecnicaJpaRepository = fichaTecnicaJpaRepository;
        this.technicalSheetCostCalculator = technicalSheetCostCalculator;
        this.composicaoCostService = composicaoCostService;
    }

    public record CustoProdutoResolvido(BigDecimal custoBase) {
    }

    public CustoProdutoResolvido resolverCustoBase(ProdutoEntity produto, UUID negocioId) {
        if (produto.getTipo() == TipoProdutoBanco.REVENDA) {
            BigDecimal custoCompra = produto.getCustoCompra();
            if (custoCompra == null || custoCompra.compareTo(BigDecimal.ZERO) <= 0) {
                throw new BusinessException(
                        "PRE_PRODUTO_NAO_PRECIFICAVEL",
                        "Produto de revenda sem custo de compra válido para precificação.",
                        HttpStatus.BAD_REQUEST
                );
            }
            return new CustoProdutoResolvido(custoCompra.setScale(SaleFeeCalculator.MONEY_SCALE, RoundingMode.HALF_UP));
        }

        if (produto.getTipo() == TipoProdutoBanco.PREPARO) {
            return new CustoProdutoResolvido(
                    composicaoCostService.custoUnitarioPreparo(produto, negocioId)
                            .setScale(SaleFeeCalculator.MONEY_SCALE, RoundingMode.HALF_UP)
            );
        }

        FichaTecnicaEntity ficha = fichaTecnicaJpaRepository.findByNegocio_IdAndProduto_Id(negocioId, produto.getId())
                .orElseThrow(() -> new BusinessException(
                        "FIC_INEXISTENTE",
                        "Produto de produção não possui ficha técnica.",
                        HttpStatus.BAD_REQUEST
                ));

        BigDecimal custoTotal = composicaoCostService.calcularCustoTotalMateriais(ficha, negocioId);
        BigDecimal custoUnitario = technicalSheetCostCalculator.custoUnitarioProducao(
                custoTotal,
                produto.getRendimento()
        );
        return new CustoProdutoResolvido(custoUnitario);
    }

    public boolean isRevenda(ProdutoEntity produto) {
        return produto.getTipo() == TipoProdutoBanco.REVENDA;
    }

    public boolean isPreparo(ProdutoEntity produto) {
        return produto.getTipo() == TipoProdutoBanco.PREPARO;
    }
}
