package com.custocerto.application.service;

import com.custocerto.application.dto.BulkDeleteRequest;
import com.custocerto.application.dto.BulkDeleteResponse;
import com.custocerto.exception.BusinessException;
import com.custocerto.infrastructure.persistence.repository.InsumoJpaRepository;
import com.custocerto.infrastructure.persistence.repository.ProdutoJpaRepository;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * Exclusão em massa temporária para testes da Central de Importação.
 * Reutiliza as mesmas regras de {@link InsumoService#excluir}, {@link ProdutoService#excluir}
 * e {@link FichaTecnicaService#excluir} — item a item, com exclusão parcial.
 */
@Service
public class BulkExclusaoTemporariaService {

    private final InsumoService insumoService;
    private final ProdutoService produtoService;
    private final FichaTecnicaService fichaTecnicaService;
    private final InsumoJpaRepository insumoJpaRepository;
    private final ProdutoJpaRepository produtoJpaRepository;
    private final MvpNegocioResolver mvpNegocioResolver;

    public BulkExclusaoTemporariaService(
            InsumoService insumoService,
            ProdutoService produtoService,
            FichaTecnicaService fichaTecnicaService,
            InsumoJpaRepository insumoJpaRepository,
            ProdutoJpaRepository produtoJpaRepository,
            MvpNegocioResolver mvpNegocioResolver
    ) {
        this.insumoService = insumoService;
        this.produtoService = produtoService;
        this.fichaTecnicaService = fichaTecnicaService;
        this.insumoJpaRepository = insumoJpaRepository;
        this.produtoJpaRepository = produtoJpaRepository;
        this.mvpNegocioResolver = mvpNegocioResolver;
    }

    public BulkDeleteResponse excluirInsumos(BulkDeleteRequest request) {
        UUID negocioId = mvpNegocioResolver.resolveOrThrow().getId();
        List<BulkDeleteResponse.Item> itens = new ArrayList<>();
        int excluidos = 0;
        int falhas = 0;

        for (UUID id : request.ids()) {
            String nome = insumoJpaRepository.findByIdAndNegocio_IdAndExcluidoEmIsNull(id, negocioId)
                    .map(e -> e.getNome())
                    .orElse(id.toString());
            try {
                insumoService.excluir(id);
                itens.add(new BulkDeleteResponse.Item(id, nome, true, null, null));
                excluidos++;
            } catch (BusinessException ex) {
                itens.add(new BulkDeleteResponse.Item(id, nome, false, ex.getCode(), ex.getMessage()));
                falhas++;
            } catch (Exception ex) {
                itens.add(new BulkDeleteResponse.Item(id, nome, false, "ERRO_INTERNO", ex.getMessage()));
                falhas++;
            }
        }

        return new BulkDeleteResponse(request.ids().size(), excluidos, falhas, itens);
    }

    public BulkDeleteResponse excluirProdutos(BulkDeleteRequest request) {
        UUID negocioId = mvpNegocioResolver.resolveOrThrow().getId();
        List<BulkDeleteResponse.Item> itens = new ArrayList<>();
        int excluidos = 0;
        int falhas = 0;

        for (UUID id : request.ids()) {
            String nome = produtoJpaRepository.findByIdAndNegocio_IdAndExcluidoEmIsNull(id, negocioId)
                    .map(e -> e.getNome())
                    .orElse(id.toString());
            try {
                produtoService.excluir(id);
                itens.add(new BulkDeleteResponse.Item(id, nome, true, null, null));
                excluidos++;
            } catch (BusinessException ex) {
                itens.add(new BulkDeleteResponse.Item(id, nome, false, ex.getCode(), ex.getMessage()));
                falhas++;
            } catch (Exception ex) {
                itens.add(new BulkDeleteResponse.Item(id, nome, false, "ERRO_INTERNO", ex.getMessage()));
                falhas++;
            }
        }

        return new BulkDeleteResponse(request.ids().size(), excluidos, falhas, itens);
    }

    /**
     * Exclui apenas fichas técnicas (não remove o produto nem ingredientes).
     * Os IDs enviados são IDs de produto que possuem ficha.
     */
    public BulkDeleteResponse excluirFichasTecnicas(BulkDeleteRequest request) {
        UUID negocioId = mvpNegocioResolver.resolveOrThrow().getId();
        List<BulkDeleteResponse.Item> itens = new ArrayList<>();
        int excluidos = 0;
        int falhas = 0;

        for (UUID produtoId : request.ids()) {
            String nome = produtoJpaRepository.findByIdAndNegocio_IdAndExcluidoEmIsNull(produtoId, negocioId)
                    .map(e -> e.getNome())
                    .orElse(produtoId.toString());
            try {
                fichaTecnicaService.excluir(produtoId);
                itens.add(new BulkDeleteResponse.Item(produtoId, nome, true, null, null));
                excluidos++;
            } catch (BusinessException ex) {
                itens.add(new BulkDeleteResponse.Item(produtoId, nome, false, ex.getCode(), ex.getMessage()));
                falhas++;
            } catch (Exception ex) {
                itens.add(new BulkDeleteResponse.Item(produtoId, nome, false, "ERRO_INTERNO", ex.getMessage()));
                falhas++;
            }
        }

        return new BulkDeleteResponse(request.ids().size(), excluidos, falhas, itens);
    }
}

