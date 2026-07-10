package com.custocerto.application.service;

import com.custocerto.application.dto.DashboardProdutoResumoResponse;
import com.custocerto.application.dto.DashboardResponse;
import com.custocerto.application.dto.DemonstrativoMensalResponse;
import com.custocerto.application.dto.MetaProgressoResponse;
import com.custocerto.application.mapper.ProdutoMapper;
import com.custocerto.domain.model.TipoProdutoBanco;
import com.custocerto.exception.BusinessException;
import com.custocerto.infrastructure.persistence.entity.ConfiguracaoNegocioEntity;
import com.custocerto.infrastructure.persistence.entity.ProdutoEntity;
import com.custocerto.infrastructure.persistence.repository.ConfiguracaoNegocioJpaRepository;
import com.custocerto.infrastructure.persistence.repository.FichaTecnicaJpaRepository;
import com.custocerto.infrastructure.persistence.repository.ProdutoJpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class DashboardService {

    private static final DateTimeFormatter MES_FORMATTER = DateTimeFormatter.ofPattern("yyyy-MM");
    private static final int MONEY_SCALE = FixedCostAllocationCalculator.MONEY_SCALE;
    private static final int MARGEM_SCALE = SaleFeeCalculator.MARGEM_SCALE;
    private static final BigDecimal MARGEM_MINIMA_SAUDAVEL = new BigDecimal("10");
    private static final int TOP_LUCRATIVOS = 5;

    private final MvpNegocioResolver mvpNegocioResolver;
    private final RelatorioMensalService relatorioMensalService;
    private final MetasService metasService;
    private final ConfiguracaoNegocioJpaRepository configuracaoNegocioJpaRepository;
    private final ProdutoJpaRepository produtoJpaRepository;
    private final FichaTecnicaJpaRepository fichaTecnicaJpaRepository;
    private final PricingSimulationService pricingSimulationService;

    public DashboardService(
            MvpNegocioResolver mvpNegocioResolver,
            RelatorioMensalService relatorioMensalService,
            MetasService metasService,
            ConfiguracaoNegocioJpaRepository configuracaoNegocioJpaRepository,
            ProdutoJpaRepository produtoJpaRepository,
            FichaTecnicaJpaRepository fichaTecnicaJpaRepository,
            PricingSimulationService pricingSimulationService
    ) {
        this.mvpNegocioResolver = mvpNegocioResolver;
        this.relatorioMensalService = relatorioMensalService;
        this.metasService = metasService;
        this.configuracaoNegocioJpaRepository = configuracaoNegocioJpaRepository;
        this.produtoJpaRepository = produtoJpaRepository;
        this.fichaTecnicaJpaRepository = fichaTecnicaJpaRepository;
        this.pricingSimulationService = pricingSimulationService;
    }

    @Transactional(readOnly = true)
    public DashboardResponse dashboard(String mesQuery) {
        UUID negocioId = mvpNegocioResolver.resolveOrThrow().getId();
        YearMonth ym = resolverMes(mesQuery);
        String mesStr = ym.format(MES_FORMATTER);

        ConfiguracaoNegocioEntity cfg = configuracaoNegocioJpaRepository.findByIdWithNegocio(negocioId)
                .orElseThrow(() -> new BusinessException(
                        "RECURSO_NAO_ENCONTRADO",
                        "Configuração do negócio não encontrada.",
                        HttpStatus.NOT_FOUND
                ));

        DemonstrativoMensalResponse demo = relatorioMensalService.demonstrativoMensal(mesStr);
        MetaProgressoResponse meta = metasService.progressoReutilizandoDemonstrativo(mesQuery, demo);

        List<ProdutoEntity> produtos = produtoJpaRepository.findAllByNegocio_IdAndExcluidoEmIsNullOrderByNomeAsc(negocioId);
        int quantidadeProdutos = (int) produtos.stream().filter(ProdutoEntity::isAtivo).count();

        Counter ignoradosSemFicha = new Counter();
        Counter ignoradosRevendaSemCusto = new Counter();
        Counter ignoradosTaxasInvalidas = new Counter();

        List<DashboardProdutoResumoResponse> analisados = new ArrayList<>();

        for (ProdutoEntity p : produtos) {
            if (!p.isAtivo()) {
                continue;
            }
            if (!produtoElegivelMargem(p, negocioId, ignoradosSemFicha, ignoradosRevendaSemCusto)) {
                continue;
            }
            try {
                PricingSimulationService.IndicadoresVendaAtualProduto ind =
                        pricingSimulationService.calcularIndicadoresPrecoVendaAtual(p, negocioId, cfg);
                analisados.add(new DashboardProdutoResumoResponse(
                        p.getId(),
                        p.getNome(),
                        ProdutoMapper.fromBanco(p.getTipo()),
                        p.getPrecoVenda().setScale(MONEY_SCALE, RoundingMode.HALF_UP),
                        ind.lucroLiquido(),
                        ind.margemLiquidaPercentual()
                ));
            } catch (BusinessException ex) {
                ignoradosTaxasInvalidas.inc();
            }
        }

        BigDecimal margemMediaProdutos = BigDecimal.ZERO.setScale(MARGEM_SCALE, RoundingMode.HALF_UP);
        if (!analisados.isEmpty()) {
            BigDecimal somaMargem = analisados.stream()
                    .map(DashboardProdutoResumoResponse::margemLiquidaPercentual)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            margemMediaProdutos = somaMargem.divide(
                    BigDecimal.valueOf(analisados.size()),
                    MARGEM_SCALE,
                    RoundingMode.HALF_UP
            );
        }

        List<DashboardProdutoResumoResponse> emRisco = analisados.stream()
                .filter(this::produtoEmRisco)
                .sorted(Comparator
                        .comparing(DashboardProdutoResumoResponse::margemLiquidaPercentual)
                        .thenComparing(DashboardProdutoResumoResponse::lucroLiquido))
                .collect(Collectors.toList());

        List<DashboardProdutoResumoResponse> maisLucrativos = analisados.stream()
                .sorted(Comparator.comparing(DashboardProdutoResumoResponse::lucroLiquido).reversed())
                .limit(TOP_LUCRATIVOS)
                .collect(Collectors.toList());

        int quantidadeProdutosEmRisco = emRisco.size();

        List<String> avisos = montarAvisosDashboard(
                demo,
                meta,
                ignoradosSemFicha.get(),
                ignoradosRevendaSemCusto.get(),
                ignoradosTaxasInvalidas.get()
        );

        return new DashboardResponse(
                mesStr,
                demo.faturamentoTotal(),
                demo.resultadoOperacional(),
                demo.margemOperacionalPercentual(),
                meta.metaMensal(),
                meta.percentualMeta(),
                meta.faltaParaMeta(),
                meta.projecaoFaturamento(),
                demo.totalCustosFixosEfetivos(),
                demo.totalDespesasVariaveis(),
                quantidadeProdutos,
                quantidadeProdutosEmRisco,
                margemMediaProdutos,
                List.copyOf(maisLucrativos),
                List.copyOf(emRisco),
                avisos
        );
    }

    private boolean produtoElegivelMargem(
            ProdutoEntity p,
            UUID negocioId,
            Counter ignoradosSemFicha,
            Counter ignoradosRevendaSemCusto
    ) {
        if (p.getTipo() == TipoProdutoBanco.PREPARO) {
            return false;
        }
        if (p.getTipo() == TipoProdutoBanco.REVENDA) {
            BigDecimal cc = p.getCustoCompra();
            if (cc == null || cc.compareTo(BigDecimal.ZERO) <= 0) {
                ignoradosRevendaSemCusto.inc();
                return false;
            }
            return true;
        }
        if (!fichaTecnicaJpaRepository.existsByProduto_IdAndNegocio_Id(p.getId(), negocioId)) {
            ignoradosSemFicha.inc();
            return false;
        }
        return true;
    }

    private boolean produtoEmRisco(DashboardProdutoResumoResponse r) {
        if (r.lucroLiquido().signum() < 0) {
            return true;
        }
        return r.margemLiquidaPercentual().compareTo(MARGEM_MINIMA_SAUDAVEL) < 0;
    }

    private YearMonth resolverMes(String mesQuery) {
        if (mesQuery == null || mesQuery.isBlank()) {
            return YearMonth.now();
        }
        try {
            return YearMonth.parse(mesQuery.trim(), MES_FORMATTER);
        } catch (DateTimeParseException e) {
            throw new BusinessException(
                    "REL_MES_INVALIDO",
                    "Parâmetro mes deve estar no formato yyyy-MM (ex.: 2026-05).",
                    HttpStatus.BAD_REQUEST
            );
        }
    }

    private List<String> montarAvisosDashboard(
            DemonstrativoMensalResponse demo,
            MetaProgressoResponse meta,
            int ignoradosSemFicha,
            int ignoradosRevendaSemCusto,
            int ignoradosTaxasInvalidas
    ) {
        Set<String> avisos = new LinkedHashSet<>();
        demo.avisos().forEach(avisos::add);
        meta.avisos().forEach(avisos::add);
        if (ignoradosSemFicha > 0) {
            avisos.add(
                    "Um ou mais produtos de produção sem ficha técnica foram ignorados no cálculo da margem média e nos painéis de produtos."
            );
        }
        if (ignoradosRevendaSemCusto > 0) {
            avisos.add(
                    "Um ou mais produtos de revenda sem custo de compra válido foram ignorados no cálculo da margem média e nos painéis de produtos."
            );
        }
        if (ignoradosTaxasInvalidas > 0) {
            avisos.add(
                    "Um ou mais produtos não puderam ter a margem calculada (ex.: soma de taxas percentuais inválida)."
            );
        }
        return List.copyOf(avisos);
    }

    private static final class Counter {
        private int n;

        void inc() {
            n++;
        }

        int get() {
            return n;
        }
    }
}
