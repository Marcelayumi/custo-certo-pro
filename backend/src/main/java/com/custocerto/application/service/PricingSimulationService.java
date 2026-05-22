package com.custocerto.application.service;

import com.custocerto.application.dto.PrecificacaoSimulacaoResponse;
import com.custocerto.application.dto.PrecificacaoSimularRequest;
import com.custocerto.application.dto.PrecificacaoTaxaResponse;
import com.custocerto.application.dto.RateioCustosFixosResponse;
import com.custocerto.application.mapper.ProdutoMapper;
import com.custocerto.domain.model.TipoProduto;
import com.custocerto.exception.BusinessException;
import com.custocerto.infrastructure.persistence.entity.ConfiguracaoNegocioEntity;
import com.custocerto.infrastructure.persistence.entity.ProdutoEntity;
import com.custocerto.infrastructure.persistence.entity.ProdutoTaxaVendaEntity;
import com.custocerto.infrastructure.persistence.entity.TaxaVendaEntity;
import com.custocerto.infrastructure.persistence.repository.ConfiguracaoNegocioJpaRepository;
import com.custocerto.infrastructure.persistence.repository.ProdutoJpaRepository;
import com.custocerto.infrastructure.persistence.repository.ProdutoTaxaVendaJpaRepository;
import com.custocerto.infrastructure.persistence.repository.TaxaVendaJpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
public class PricingSimulationService {

    /** Indicadores com {@code precoVenda} atual, taxas vinculadas e sem rateio de custo fixo. */
    public record IndicadoresVendaAtualProduto(
            BigDecimal lucroLiquido,
            BigDecimal margemLiquidaPercentual
    ) {
    }

    private final MvpNegocioResolver mvpNegocioResolver;
    private final ProdutoJpaRepository produtoJpaRepository;
    private final ConfiguracaoNegocioJpaRepository configuracaoNegocioJpaRepository;
    private final ProdutoTaxaVendaJpaRepository produtoTaxaVendaJpaRepository;
    private final TaxaVendaJpaRepository taxaVendaJpaRepository;
    private final ProdutoCostResolver produtoCostResolver;
    private final LaborCostCalculator laborCostCalculator;
    private final SaleFeeCalculator saleFeeCalculator;
    private final CustoFixoService custoFixoService;

    public PricingSimulationService(
            MvpNegocioResolver mvpNegocioResolver,
            ProdutoJpaRepository produtoJpaRepository,
            ConfiguracaoNegocioJpaRepository configuracaoNegocioJpaRepository,
            ProdutoTaxaVendaJpaRepository produtoTaxaVendaJpaRepository,
            TaxaVendaJpaRepository taxaVendaJpaRepository,
            ProdutoCostResolver produtoCostResolver,
            LaborCostCalculator laborCostCalculator,
            SaleFeeCalculator saleFeeCalculator,
            CustoFixoService custoFixoService
    ) {
        this.mvpNegocioResolver = mvpNegocioResolver;
        this.produtoJpaRepository = produtoJpaRepository;
        this.configuracaoNegocioJpaRepository = configuracaoNegocioJpaRepository;
        this.produtoTaxaVendaJpaRepository = produtoTaxaVendaJpaRepository;
        this.taxaVendaJpaRepository = taxaVendaJpaRepository;
        this.produtoCostResolver = produtoCostResolver;
        this.laborCostCalculator = laborCostCalculator;
        this.saleFeeCalculator = saleFeeCalculator;
        this.custoFixoService = custoFixoService;
    }

    @Transactional(readOnly = true)
    public PrecificacaoSimulacaoResponse simular(PrecificacaoSimularRequest request) {
        UUID negocioId = mvpNegocioResolver.resolveOrThrow().getId();

        ProdutoEntity produto = produtoJpaRepository.findByIdAndNegocio_IdAndExcluidoEmIsNull(request.produtoId(), negocioId)
                .orElseThrow(() -> new BusinessException(
                        "RECURSO_NAO_ENCONTRADO",
                        "Produto não encontrado.",
                        HttpStatus.NOT_FOUND
                ));

        ConfiguracaoNegocioEntity config = configuracaoNegocioJpaRepository.findByIdWithNegocio(negocioId)
                .orElseThrow(() -> new BusinessException(
                        "RECURSO_NAO_ENCONTRADO",
                        "Configuração do negócio não encontrada.",
                        HttpStatus.NOT_FOUND
                ));

        List<String> avisos = new ArrayList<>();
        boolean incluirCustoFixo = Boolean.TRUE.equals(request.incluirCustoFixoMedio());
        BigDecimal custoFixoRateado = BigDecimal.ZERO.setScale(SaleFeeCalculator.MONEY_SCALE, RoundingMode.HALF_UP);
        if (incluirCustoFixo) {
            RateioCustosFixosResponse rateio = custoFixoService.calcularRateio();
            custoFixoRateado = rateio.custoFixoPorUnidade();
            if (rateio.itens().isEmpty() || rateio.totalEfetivo().compareTo(BigDecimal.ZERO) == 0) {
                avisos.add("Nenhum custo fixo ativo encontrado para rateio.");
            }
        }

        BigDecimal precoVendaAtual = produto.getPrecoVenda();
        BigDecimal precoUsado = request.precoSimulado() != null
                ? request.precoSimulado().setScale(SaleFeeCalculator.MONEY_SCALE, RoundingMode.HALF_UP)
                : precoVendaAtual;

        ProdutoCostResolver.CustoProdutoResolvido custoResolvido = produtoCostResolver.resolverCustoBase(produto, negocioId);
        BigDecimal custoBase = custoResolvido.custoBase();

        BigDecimal custoMaoDeObra;
        if (produtoCostResolver.isRevenda(produto)) {
            custoMaoDeObra = BigDecimal.ZERO.setScale(LaborCostCalculator.CUSTO_MAO_OBRA_SCALE, RoundingMode.HALF_UP);
        } else {
            custoMaoDeObra = laborCostCalculator.custoMaoDeObraPorUnidade(
                    produto.getTempoProducaoMinutos(),
                    config.getCustoHoraTrabalho(),
                    produto.getRendimento()
            );
        }

        BigDecimal custoDiretoTotal = custoBase.add(custoMaoDeObra).setScale(SaleFeeCalculator.MONEY_SCALE, RoundingMode.HALF_UP);

        List<TaxaVendaEntity> taxasVinculadasAtivas = carregarTaxasVinculadasAtivas(request.produtoId(), negocioId);
        SaleFeeCalculator.TaxasAgregadas taxas = saleFeeCalculator.agregarTaxas(taxasVinculadasAtivas);
        saleFeeCalculator.validarPercentuais(taxas.totalTaxasPercentuais());

        BigDecimal valorTaxasSobrePreco = saleFeeCalculator.valorTaxasSobrePreco(
                precoUsado,
                taxas.totalTaxasPercentuais(),
                taxas.totalTaxasFixas()
        );

        BigDecimal lucroLiquido = precoUsado
                .subtract(custoDiretoTotal)
                .subtract(valorTaxasSobrePreco)
                .subtract(custoFixoRateado)
                .setScale(SaleFeeCalculator.MONEY_SCALE, RoundingMode.HALF_UP);

        BigDecimal margemLiquida = saleFeeCalculator.margemLiquidaPercentual(lucroLiquido, precoUsado);

        BigDecimal precoSugerido = null;
        if (request.lucroDesejadoReais() != null) {
            precoSugerido = saleFeeCalculator.precoSugerido(
                    custoDiretoTotal,
                    request.lucroDesejadoReais(),
                    taxas.totalTaxasFixas(),
                    custoFixoRateado,
                    taxas.totalTaxasPercentuais()
            );
        }

        List<PrecificacaoTaxaResponse> composicao = saleFeeCalculator.composicaoComValoresCalculados(
                taxas.composicao(),
                precoUsado
        );

        TipoProduto tipoApi = ProdutoMapper.fromBanco(produto.getTipo());

        return new PrecificacaoSimulacaoResponse(
                produto.getId(),
                produto.getNome(),
                tipoApi,
                precoVendaAtual,
                precoUsado,
                custoBase,
                custoMaoDeObra,
                custoFixoRateado,
                custoDiretoTotal,
                taxas.totalTaxasPercentuais(),
                taxas.totalTaxasFixas(),
                valorTaxasSobrePreco,
                lucroLiquido,
                margemLiquida,
                precoSugerido,
                composicao,
                List.copyOf(avisos)
        );
    }

    /**
     * Lucro e margem líquida com preço de venda atual, taxas vinculadas ativas e sem custo fixo rateado.
     */
    @Transactional(readOnly = true)
    public IndicadoresVendaAtualProduto calcularIndicadoresPrecoVendaAtual(
            ProdutoEntity produto,
            UUID negocioId,
            ConfiguracaoNegocioEntity config
    ) {
        BigDecimal custoFixoZero = BigDecimal.ZERO.setScale(SaleFeeCalculator.MONEY_SCALE, RoundingMode.HALF_UP);
        BigDecimal precoUsado = produto.getPrecoVenda().setScale(SaleFeeCalculator.MONEY_SCALE, RoundingMode.HALF_UP);

        ProdutoCostResolver.CustoProdutoResolvido custoResolvido = produtoCostResolver.resolverCustoBase(produto, negocioId);
        BigDecimal custoBase = custoResolvido.custoBase();

        BigDecimal custoMaoDeObra;
        if (produtoCostResolver.isRevenda(produto)) {
            custoMaoDeObra = BigDecimal.ZERO.setScale(LaborCostCalculator.CUSTO_MAO_OBRA_SCALE, RoundingMode.HALF_UP);
        } else {
            custoMaoDeObra = laborCostCalculator.custoMaoDeObraPorUnidade(
                    produto.getTempoProducaoMinutos(),
                    config.getCustoHoraTrabalho(),
                    produto.getRendimento()
            );
        }

        BigDecimal custoDiretoTotal = custoBase.add(custoMaoDeObra).setScale(SaleFeeCalculator.MONEY_SCALE, RoundingMode.HALF_UP);

        List<TaxaVendaEntity> taxasVinculadasAtivas = carregarTaxasVinculadasAtivas(produto.getId(), negocioId);
        SaleFeeCalculator.TaxasAgregadas taxas = saleFeeCalculator.agregarTaxas(taxasVinculadasAtivas);
        saleFeeCalculator.validarPercentuais(taxas.totalTaxasPercentuais());

        BigDecimal valorTaxasSobrePreco = saleFeeCalculator.valorTaxasSobrePreco(
                precoUsado,
                taxas.totalTaxasPercentuais(),
                taxas.totalTaxasFixas()
        );

        BigDecimal lucroLiquido = precoUsado
                .subtract(custoDiretoTotal)
                .subtract(valorTaxasSobrePreco)
                .subtract(custoFixoZero)
                .setScale(SaleFeeCalculator.MONEY_SCALE, RoundingMode.HALF_UP);

        BigDecimal margemLiquida = saleFeeCalculator.margemLiquidaPercentual(lucroLiquido, precoUsado);
        return new IndicadoresVendaAtualProduto(lucroLiquido, margemLiquida);
    }

    private List<TaxaVendaEntity> carregarTaxasVinculadasAtivas(UUID produtoId, UUID negocioId) {
        List<ProdutoTaxaVendaEntity> vinculos = produtoTaxaVendaJpaRepository.findAllByIdProdutoIdOrderByCriadoEmAsc(produtoId);
        List<TaxaVendaEntity> taxas = new ArrayList<>();
        for (ProdutoTaxaVendaEntity vinculo : vinculos) {
            UUID taxaId = vinculo.getId().getTaxaVendaId();
            TaxaVendaEntity taxa = taxaVendaJpaRepository.findByIdAndNegocio_IdAndExcluidoEmIsNull(taxaId, negocioId)
                    .orElseThrow(() -> new BusinessException(
                            "RECURSO_NAO_ENCONTRADO",
                            "Taxa de venda vinculada não encontrada.",
                            HttpStatus.NOT_FOUND
                    ));
            if (taxa.isAtiva()) {
                taxas.add(taxa);
            }
        }
        return taxas;
    }
}
