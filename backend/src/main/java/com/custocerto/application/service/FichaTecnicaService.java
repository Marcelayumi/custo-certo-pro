package com.custocerto.application.service;

import com.custocerto.application.dto.FichaTecnicaItemRequest;
import com.custocerto.application.dto.FichaTecnicaResponse;
import com.custocerto.application.dto.FichaTecnicaUpsertRequest;
import com.custocerto.domain.model.TipoProdutoBanco;
import com.custocerto.exception.BusinessException;
import com.custocerto.infrastructure.persistence.entity.FichaTecnicaEntity;
import com.custocerto.infrastructure.persistence.entity.FichaTecnicaItemEntity;
import com.custocerto.infrastructure.persistence.entity.FichaTecnicaItemRevisaoEntity;
import com.custocerto.infrastructure.persistence.entity.FichaTecnicaRevisaoEntity;
import com.custocerto.infrastructure.persistence.entity.InsumoEntity;
import com.custocerto.infrastructure.persistence.entity.ProdutoEntity;
import com.custocerto.infrastructure.persistence.repository.FichaTecnicaItemJpaRepository;
import com.custocerto.infrastructure.persistence.repository.FichaTecnicaItemRevisaoJpaRepository;
import com.custocerto.infrastructure.persistence.repository.FichaTecnicaJpaRepository;
import com.custocerto.infrastructure.persistence.repository.FichaTecnicaRevisaoJpaRepository;
import com.custocerto.infrastructure.persistence.repository.InsumoJpaRepository;
import com.custocerto.infrastructure.persistence.repository.ProdutoJpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class FichaTecnicaService {

    private final MvpNegocioResolver mvpNegocioResolver;
    private final ProdutoJpaRepository produtoJpaRepository;
    private final InsumoJpaRepository insumoJpaRepository;
    private final FichaTecnicaJpaRepository fichaTecnicaJpaRepository;
    private final FichaTecnicaItemJpaRepository fichaTecnicaItemJpaRepository;
    private final FichaTecnicaRevisaoJpaRepository fichaTecnicaRevisaoJpaRepository;
    private final FichaTecnicaItemRevisaoJpaRepository fichaTecnicaItemRevisaoJpaRepository;
    private final TechnicalSheetCostCalculator technicalSheetCostCalculator;

    public FichaTecnicaService(
            MvpNegocioResolver mvpNegocioResolver,
            ProdutoJpaRepository produtoJpaRepository,
            InsumoJpaRepository insumoJpaRepository,
            FichaTecnicaJpaRepository fichaTecnicaJpaRepository,
            FichaTecnicaItemJpaRepository fichaTecnicaItemJpaRepository,
            FichaTecnicaRevisaoJpaRepository fichaTecnicaRevisaoJpaRepository,
            FichaTecnicaItemRevisaoJpaRepository fichaTecnicaItemRevisaoJpaRepository,
            TechnicalSheetCostCalculator technicalSheetCostCalculator
    ) {
        this.mvpNegocioResolver = mvpNegocioResolver;
        this.produtoJpaRepository = produtoJpaRepository;
        this.insumoJpaRepository = insumoJpaRepository;
        this.fichaTecnicaJpaRepository = fichaTecnicaJpaRepository;
        this.fichaTecnicaItemJpaRepository = fichaTecnicaItemJpaRepository;
        this.fichaTecnicaRevisaoJpaRepository = fichaTecnicaRevisaoJpaRepository;
        this.fichaTecnicaItemRevisaoJpaRepository = fichaTecnicaItemRevisaoJpaRepository;
        this.technicalSheetCostCalculator = technicalSheetCostCalculator;
    }

    @Transactional(readOnly = true)
    public FichaTecnicaResponse obter(UUID produtoId) {
        UUID negocioId = mvpNegocioResolver.resolveOrThrow().getId();
        ProdutoEntity produto = carregarProdutoDoNegocio(produtoId, negocioId);
        garantirProdutoProducao(produto);
        FichaTecnicaEntity ficha = fichaTecnicaJpaRepository.findByNegocio_IdAndProduto_Id(negocioId, produtoId)
                .orElseThrow(() -> new BusinessException(
                        "RECURSO_NAO_ENCONTRADO",
                        "Ficha técnica não encontrada.",
                        HttpStatus.NOT_FOUND
                ));
        return montarResponse(ficha, produto);
    }

    @Transactional
    public FichaTecnicaResponse substituir(UUID produtoId, FichaTecnicaUpsertRequest request) {
        UUID negocioId = mvpNegocioResolver.resolveOrThrow().getId();
        ProdutoEntity produto = carregarProdutoDoNegocio(produtoId, negocioId);
        garantirProdutoProducao(produto);

        if (request.itens() == null || request.itens().isEmpty()) {
            throw new BusinessException(
                    "FIC_COMPOSICAO_VAZIA",
                    "A ficha técnica deve ter pelo menos um insumo.",
                    HttpStatus.BAD_REQUEST
            );
        }

        Set<UUID> idsInsumo = request.itens().stream().map(FichaTecnicaItemRequest::insumoId).collect(Collectors.toSet());
        if (idsInsumo.size() != request.itens().size()) {
            throw new BusinessException(
                    "VAL_ERRO_VALIDACAO",
                    "Não é permitido repetir o mesmo insumo na composição.",
                    HttpStatus.BAD_REQUEST
            );
        }

        List<LinhaCalculada> linhas = new ArrayList<>();
        for (int i = 0; i < request.itens().size(); i++) {
            FichaTecnicaItemRequest itemReq = request.itens().get(i);
            if (itemReq.quantidade().compareTo(BigDecimal.ZERO) <= 0) {
                throw new BusinessException(
                        "FIC_QUANTIDADE_INVALIDA",
                        "Quantidade do insumo deve ser maior que zero.",
                        HttpStatus.BAD_REQUEST
                );
            }
            InsumoEntity insumo = insumoJpaRepository.findByIdAndNegocio_IdAndExcluidoEmIsNull(itemReq.insumoId(), negocioId)
                    .orElseThrow(() -> new BusinessException(
                            "FIC_INSUMO_INEXISTENTE",
                            "Insumo não encontrado ou indisponível para este negócio.",
                            HttpStatus.BAD_REQUEST
                    ));
            if (!insumo.isAtivo()) {
                throw new BusinessException(
                        "FIC_INSUMO_INEXISTENTE",
                        "Insumo não encontrado ou indisponível para este negócio.",
                        HttpStatus.BAD_REQUEST
                );
            }
            BigDecimal custoLinha = technicalSheetCostCalculator.custoLinha(insumo.getPrecoUnitarioCalculado(), itemReq.quantidade());
            linhas.add(new LinhaCalculada(insumo, itemReq.quantidade(), custoLinha, (short) i));
        }

        List<BigDecimal> custosLinha = linhas.stream().map(LinhaCalculada::custoLinha).toList();
        BigDecimal custoTotal = technicalSheetCostCalculator.custoTotalMateriais(custosLinha);
        BigDecimal custoUnitarioProducao = technicalSheetCostCalculator.custoUnitarioProducao(custoTotal, produto.getRendimento());

        OffsetDateTime agora = OffsetDateTime.now();
        Optional<FichaTecnicaEntity> existente = fichaTecnicaJpaRepository.findByNegocio_IdAndProduto_Id(negocioId, produtoId);
        FichaTecnicaEntity ficha;
        int numeroRevisao;

        if (existente.isEmpty()) {
            ficha = new FichaTecnicaEntity();
            ficha.setId(UUID.randomUUID());
            ficha.setNegocio(produto.getNegocio());
            ficha.setProduto(produto);
            ficha.setRevisaoAtual(1);
            ficha.setCustoTotalMateriais(custoTotal);
            ficha.setCriadoEm(agora);
            ficha.setAtualizadoEm(agora);
            ficha = fichaTecnicaJpaRepository.save(ficha);
            numeroRevisao = 1;
        } else {
            ficha = existente.get();
            numeroRevisao = ficha.getRevisaoAtual() + 1;
            fichaTecnicaItemJpaRepository.deleteByFichaTecnica_Id(ficha.getId());
            fichaTecnicaItemJpaRepository.flush();
            ficha.setRevisaoAtual(numeroRevisao);
            ficha.setCustoTotalMateriais(custoTotal);
            ficha.setAtualizadoEm(agora);
            ficha = fichaTecnicaJpaRepository.save(ficha);
        }

        for (LinhaCalculada linha : linhas) {
            FichaTecnicaItemEntity item = new FichaTecnicaItemEntity();
            item.setId(UUID.randomUUID());
            item.setFichaTecnica(ficha);
            item.setInsumo(linha.insumo());
            item.setQuantidade(linha.quantidade());
            item.setCustoLinha(linha.custoLinha());
            item.setOrdem(linha.ordem());
            fichaTecnicaItemJpaRepository.save(item);
        }

        FichaTecnicaRevisaoEntity revisao = new FichaTecnicaRevisaoEntity();
        revisao.setId(UUID.randomUUID());
        revisao.setFichaTecnica(ficha);
        revisao.setNumeroRevisao(numeroRevisao);
        revisao.setCustoTotalMateriais(custoTotal);
        revisao.setRegistradoEm(agora);
        revisao.setRegistradoPor(null);
        revisao = fichaTecnicaRevisaoJpaRepository.save(revisao);

        for (LinhaCalculada linha : linhas) {
            FichaTecnicaItemRevisaoEntity itemRev = new FichaTecnicaItemRevisaoEntity();
            itemRev.setId(UUID.randomUUID());
            itemRev.setRevisao(revisao);
            itemRev.setInsumo(linha.insumo());
            itemRev.setQuantidade(linha.quantidade());
            itemRev.setCustoLinha(linha.custoLinha());
            itemRev.setOrdem(linha.ordem());
            fichaTecnicaItemRevisaoJpaRepository.save(itemRev);
        }

        return toResponse(ficha, produto, linhas, custoTotal, custoUnitarioProducao);
    }

    @Transactional
    public void excluir(UUID produtoId) {
        UUID negocioId = mvpNegocioResolver.resolveOrThrow().getId();
        ProdutoEntity produto = carregarProdutoDoNegocio(produtoId, negocioId);
        garantirProdutoProducao(produto);
        FichaTecnicaEntity ficha = fichaTecnicaJpaRepository.findByNegocio_IdAndProduto_Id(negocioId, produtoId)
                .orElseThrow(() -> new BusinessException(
                        "RECURSO_NAO_ENCONTRADO",
                        "Ficha técnica não encontrada.",
                        HttpStatus.NOT_FOUND
                ));
        fichaTecnicaJpaRepository.delete(ficha);
    }

    private ProdutoEntity carregarProdutoDoNegocio(UUID produtoId, UUID negocioId) {
        return produtoJpaRepository.findByIdAndNegocio_IdAndExcluidoEmIsNull(produtoId, negocioId)
                .orElseThrow(() -> new BusinessException(
                        "RECURSO_NAO_ENCONTRADO",
                        "Produto não encontrado.",
                        HttpStatus.NOT_FOUND
                ));
    }

    private static void garantirProdutoProducao(ProdutoEntity produto) {
        if (produto.getTipo() == TipoProdutoBanco.REVENDA) {
            throw new BusinessException(
                    "FIC_PRODUTO_REVENDA",
                    "Produto de revenda não possui ficha técnica.",
                    HttpStatus.BAD_REQUEST
            );
        }
    }

    private FichaTecnicaResponse montarResponse(FichaTecnicaEntity ficha, ProdutoEntity produto) {
        List<FichaTecnicaItemEntity> itens = fichaTecnicaItemJpaRepository.findAllByFichaTecnica_IdOrderByOrdemAsc(ficha.getId());
        List<LinhaCalculada> linhas = itens.stream()
                .map(it -> new LinhaCalculada(
                        it.getInsumo(),
                        it.getQuantidade(),
                        it.getCustoLinha(),
                        it.getOrdem()
                ))
                .toList();
        BigDecimal custoTotal = ficha.getCustoTotalMateriais();
        BigDecimal custoUnit = technicalSheetCostCalculator.custoUnitarioProducao(custoTotal, produto.getRendimento());
        return toResponse(ficha, produto, linhas, custoTotal, custoUnit);
    }

    private static FichaTecnicaResponse toResponse(
            FichaTecnicaEntity ficha,
            ProdutoEntity produto,
            List<LinhaCalculada> linhas,
            BigDecimal custoTotalMateriais,
            BigDecimal custoUnitarioProducao
    ) {
        List<FichaTecnicaResponse.Item> itensResp = linhas.stream()
                .map(l -> new FichaTecnicaResponse.Item(
                        l.insumo().getId(),
                        l.insumo().getNome(),
                        l.insumo().getTipo(),
                        l.quantidade(),
                        l.custoLinha(),
                        l.ordem()
                ))
                .toList();
        return new FichaTecnicaResponse(
                produto.getId(),
                ficha.getRevisaoAtual(),
                custoTotalMateriais,
                custoUnitarioProducao,
                itensResp,
                ficha.getAtualizadoEm()
        );
    }

    private record LinhaCalculada(InsumoEntity insumo, BigDecimal quantidade, BigDecimal custoLinha, short ordem) {
    }
}
