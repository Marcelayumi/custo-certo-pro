package com.custocerto.application.service;

import com.custocerto.application.dto.FichaTecnicaItemRequest;
import com.custocerto.application.dto.FichaTecnicaResponse;
import com.custocerto.application.dto.FichaTecnicaUpsertRequest;
import com.custocerto.domain.model.TipoInsumo;
import com.custocerto.domain.model.TipoItemComposicao;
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
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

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
    private final FichaTecnicaComposicaoCostService composicaoCostService;

    public FichaTecnicaService(
            MvpNegocioResolver mvpNegocioResolver,
            ProdutoJpaRepository produtoJpaRepository,
            InsumoJpaRepository insumoJpaRepository,
            FichaTecnicaJpaRepository fichaTecnicaJpaRepository,
            FichaTecnicaItemJpaRepository fichaTecnicaItemJpaRepository,
            FichaTecnicaRevisaoJpaRepository fichaTecnicaRevisaoJpaRepository,
            FichaTecnicaItemRevisaoJpaRepository fichaTecnicaItemRevisaoJpaRepository,
            TechnicalSheetCostCalculator technicalSheetCostCalculator,
            FichaTecnicaComposicaoCostService composicaoCostService
    ) {
        this.mvpNegocioResolver = mvpNegocioResolver;
        this.produtoJpaRepository = produtoJpaRepository;
        this.insumoJpaRepository = insumoJpaRepository;
        this.fichaTecnicaJpaRepository = fichaTecnicaJpaRepository;
        this.fichaTecnicaItemJpaRepository = fichaTecnicaItemJpaRepository;
        this.fichaTecnicaRevisaoJpaRepository = fichaTecnicaRevisaoJpaRepository;
        this.fichaTecnicaItemRevisaoJpaRepository = fichaTecnicaItemRevisaoJpaRepository;
        this.technicalSheetCostCalculator = technicalSheetCostCalculator;
        this.composicaoCostService = composicaoCostService;
    }

    @Transactional(readOnly = true)
    public FichaTecnicaResponse obter(UUID produtoId) {
        UUID negocioId = mvpNegocioResolver.resolveOrThrow().getId();
        ProdutoEntity produto = carregarProdutoDoNegocio(produtoId, negocioId);
        garantirProdutoComFicha(produto);
        FichaTecnicaEntity ficha = fichaTecnicaJpaRepository.findByNegocio_IdAndProduto_Id(negocioId, produtoId)
                .orElseThrow(() -> new BusinessException(
                        "RECURSO_NAO_ENCONTRADO",
                        "Ficha técnica não encontrada.",
                        HttpStatus.NOT_FOUND
                ));
        return montarResponse(ficha, produto, negocioId);
    }

    @Transactional
    public FichaTecnicaResponse substituir(UUID produtoId, FichaTecnicaUpsertRequest request) {
        UUID negocioId = mvpNegocioResolver.resolveOrThrow().getId();
        ProdutoEntity produto = carregarProdutoDoNegocio(produtoId, negocioId);
        garantirProdutoComFicha(produto);

        if (request.itens() == null || request.itens().isEmpty()) {
            throw new BusinessException(
                    "FIC_COMPOSICAO_VAZIA",
                    "A ficha técnica deve ter pelo menos um item na composição.",
                    HttpStatus.BAD_REQUEST
            );
        }

        validarItensUnicos(request.itens());

        List<LinhaCalculada> linhas = new ArrayList<>();
        for (int i = 0; i < request.itens().size(); i++) {
            linhas.add(resolverLinha(request.itens().get(i), produtoId, negocioId, (short) i));
        }

        Set<UUID> preparosEmResolucao = new HashSet<>();
        List<BigDecimal> custosLinha = new ArrayList<>();
        for (LinhaCalculada linha : linhas) {
            FichaTecnicaItemEntity itemTemp = new FichaTecnicaItemEntity();
            itemTemp.setTipoItem(linha.tipoItem());
            itemTemp.setInsumo(linha.insumo());
            itemTemp.setPreparoProduto(linha.preparoProduto());
            itemTemp.setQuantidade(linha.quantidade());
            custosLinha.add(composicaoCostService.custoLinhaAoVivo(itemTemp, negocioId, preparosEmResolucao));
        }

        for (int i = 0; i < linhas.size(); i++) {
            linhas.set(i, linhas.get(i).withCustoLinha(custosLinha.get(i)));
        }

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
            item.setTipoItem(linha.tipoItem());
            item.setInsumo(linha.insumo());
            item.setPreparoProduto(linha.preparoProduto());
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
            itemRev.setTipoItem(linha.tipoItem());
            itemRev.setInsumo(linha.insumo());
            itemRev.setPreparoProduto(linha.preparoProduto());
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
        garantirProdutoComFicha(produto);
        FichaTecnicaEntity ficha = fichaTecnicaJpaRepository.findByNegocio_IdAndProduto_Id(negocioId, produtoId)
                .orElseThrow(() -> new BusinessException(
                        "RECURSO_NAO_ENCONTRADO",
                        "Ficha técnica não encontrada.",
                        HttpStatus.NOT_FOUND
                ));
        fichaTecnicaJpaRepository.delete(ficha);
    }

    private LinhaCalculada resolverLinha(
            FichaTecnicaItemRequest itemReq,
            UUID produtoPaiId,
            UUID negocioId,
            short ordem
    ) {
        if (itemReq.quantidade().compareTo(BigDecimal.ZERO) <= 0) {
            throw new BusinessException(
                    "FIC_QUANTIDADE_INVALIDA",
                    "Quantidade deve ser maior que zero.",
                    HttpStatus.BAD_REQUEST
            );
        }

        TipoItemComposicao tipo = resolverTipoItem(itemReq);

        if (tipo == TipoItemComposicao.PREPARO) {
            UUID preparoId = itemReq.preparoProdutoId();
            if (preparoId == null) {
                throw new BusinessException(
                        "FIC_PREPARO_OBRIGATORIO",
                        "Informe o preparo para linhas do tipo PREPARO.",
                        HttpStatus.BAD_REQUEST
                );
            }
            if (preparoId.equals(produtoPaiId)) {
                throw new BusinessException(
                        "FIC_PREPARO_AUTO_REFERENCIA",
                        "Um produto não pode referenciar a si mesmo como preparo.",
                        HttpStatus.BAD_REQUEST
                );
            }
            ProdutoEntity preparo = produtoJpaRepository.findByIdAndNegocio_IdAndExcluidoEmIsNull(preparoId, negocioId)
                    .orElseThrow(() -> new BusinessException(
                            "FIC_PREPARO_INEXISTENTE",
                            "Preparo não encontrado ou indisponível.",
                            HttpStatus.BAD_REQUEST
                    ));
            if (preparo.getTipo() != TipoProdutoBanco.PREPARO) {
                throw new BusinessException(
                        "FIC_PREPARO_TIPO_INVALIDO",
                        "O produto selecionado não é um preparo.",
                        HttpStatus.BAD_REQUEST
                );
            }
            if (!fichaTecnicaJpaRepository.findByNegocio_IdAndProduto_Id(negocioId, preparoId).isPresent()) {
                throw new BusinessException(
                        "FIC_PREPARO_SEM_FICHA",
                        "O preparo \"" + preparo.getNome() + "\" ainda não possui ficha técnica.",
                        HttpStatus.BAD_REQUEST
                );
            }
            return new LinhaCalculada(tipo, null, preparo, itemReq.quantidade(), BigDecimal.ZERO, ordem);
        }

        UUID insumoId = itemReq.insumoId();
        if (insumoId == null) {
            throw new BusinessException(
                    "FIC_INSUMO_OBRIGATORIO",
                    "Informe o insumo para linhas de ingrediente ou embalagem.",
                    HttpStatus.BAD_REQUEST
            );
        }
        InsumoEntity insumo = insumoJpaRepository.findByIdAndNegocio_IdAndExcluidoEmIsNull(insumoId, negocioId)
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
        TipoItemComposicao tipoPersistido = insumo.getTipo() == TipoInsumo.EMBALAGEM
                ? TipoItemComposicao.EMBALAGEM
                : TipoItemComposicao.INSUMO;
        return new LinhaCalculada(tipoPersistido, insumo, null, itemReq.quantidade(), BigDecimal.ZERO, ordem);
    }

    private static TipoItemComposicao resolverTipoItem(FichaTecnicaItemRequest itemReq) {
        if (itemReq.tipoItem() == TipoItemComposicao.PREPARO || itemReq.preparoProdutoId() != null) {
            return TipoItemComposicao.PREPARO;
        }
        return itemReq.tipoItem() != null ? itemReq.tipoItem() : TipoItemComposicao.INSUMO;
    }

    private static void validarItensUnicos(List<FichaTecnicaItemRequest> itens) {
        Set<String> chaves = new HashSet<>();
        for (FichaTecnicaItemRequest item : itens) {
            TipoItemComposicao tipo = resolverTipoItem(item);
            String chave = tipo == TipoItemComposicao.PREPARO
                    ? "P:" + item.preparoProdutoId()
                    : "I:" + item.insumoId();
            if (!chaves.add(chave)) {
                throw new BusinessException(
                        "VAL_ERRO_VALIDACAO",
                        "Não é permitido repetir o mesmo item na composição.",
                        HttpStatus.BAD_REQUEST
                );
            }
        }
    }

    private ProdutoEntity carregarProdutoDoNegocio(UUID produtoId, UUID negocioId) {
        return produtoJpaRepository.findByIdAndNegocio_IdAndExcluidoEmIsNull(produtoId, negocioId)
                .orElseThrow(() -> new BusinessException(
                        "RECURSO_NAO_ENCONTRADO",
                        "Produto não encontrado.",
                        HttpStatus.NOT_FOUND
                ));
    }

    private static void garantirProdutoComFicha(ProdutoEntity produto) {
        if (produto.getTipo() == TipoProdutoBanco.REVENDA) {
            throw new BusinessException(
                    "FIC_PRODUTO_REVENDA",
                    "Produto de revenda não possui ficha técnica.",
                    HttpStatus.BAD_REQUEST
            );
        }
    }

    private FichaTecnicaResponse montarResponse(FichaTecnicaEntity ficha, ProdutoEntity produto, UUID negocioId) {
        List<FichaTecnicaItemEntity> itens = fichaTecnicaItemJpaRepository.findAllByFichaTecnica_IdOrderByOrdemAsc(ficha.getId());
        List<LinhaCalculada> linhas = new ArrayList<>();
        Set<UUID> preparosEmResolucao = new HashSet<>();
        BigDecimal custoTotal = BigDecimal.ZERO;

        for (FichaTecnicaItemEntity item : itens) {
            BigDecimal custoLinha = composicaoCostService.custoLinhaAoVivo(item, negocioId, preparosEmResolucao);
            custoTotal = custoTotal.add(custoLinha);
            linhas.add(new LinhaCalculada(
                    item.getTipoItem(),
                    item.getInsumo(),
                    item.getPreparoProduto(),
                    item.getQuantidade(),
                    custoLinha,
                    item.getOrdem()
            ));
        }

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
                .map(l -> {
                    if (l.tipoItem() == TipoItemComposicao.PREPARO) {
                        return new FichaTecnicaResponse.Item(
                                l.tipoItem(),
                                null,
                                l.preparoProduto().getId(),
                                l.preparoProduto().getNome(),
                                null,
                                l.preparoProduto().getUnidadeRendimento(),
                                l.quantidade(),
                                l.custoLinha(),
                                l.ordem()
                        );
                    }
                    return new FichaTecnicaResponse.Item(
                            l.tipoItem(),
                            l.insumo().getId(),
                            null,
                            l.insumo().getNome(),
                            l.insumo().getTipo(),
                            l.insumo().getUnidadeMedida(),
                            l.quantidade(),
                            l.custoLinha(),
                            l.ordem()
                    );
                })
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

    private record LinhaCalculada(
            TipoItemComposicao tipoItem,
            InsumoEntity insumo,
            ProdutoEntity preparoProduto,
            BigDecimal quantidade,
            BigDecimal custoLinha,
            short ordem
    ) {
        LinhaCalculada withCustoLinha(BigDecimal novoCusto) {
            return new LinhaCalculada(tipoItem, insumo, preparoProduto, quantidade, novoCusto, ordem);
        }
    }
}
