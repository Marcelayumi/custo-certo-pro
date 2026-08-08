package com.custocerto.application.service;

import com.custocerto.application.dto.FichaTecnicaItemRequest;
import com.custocerto.application.dto.FichaTecnicaResponse;
import com.custocerto.application.dto.FichaTecnicaUpsertRequest;
import com.custocerto.domain.model.TipoInsumo;
import com.custocerto.domain.model.TipoItemComposicao;
import com.custocerto.domain.model.TipoProdutoBanco;
import com.custocerto.domain.model.UnidadeMedida;
import com.custocerto.infrastructure.persistence.entity.FichaTecnicaEntity;
import com.custocerto.infrastructure.persistence.entity.FichaTecnicaItemEntity;
import com.custocerto.infrastructure.persistence.entity.InsumoEntity;
import com.custocerto.infrastructure.persistence.entity.NegocioEntity;
import com.custocerto.infrastructure.persistence.entity.ProdutoEntity;
import com.custocerto.infrastructure.persistence.repository.FichaTecnicaItemJpaRepository;
import com.custocerto.infrastructure.persistence.repository.FichaTecnicaItemRevisaoJpaRepository;
import com.custocerto.infrastructure.persistence.repository.FichaTecnicaJpaRepository;
import com.custocerto.infrastructure.persistence.repository.FichaTecnicaRevisaoJpaRepository;
import com.custocerto.infrastructure.persistence.repository.InsumoJpaRepository;
import com.custocerto.infrastructure.persistence.repository.ProdutoJpaRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anySet;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

/**
 * Contrato mínimo: ficha com INSUMO + EMBALAGEM persiste tipos e quantidades.
 * Não altera regras de precificação — só garante persistência estrutural.
 */
@ExtendWith(MockitoExtension.class)
class FichaTecnicaServiceInsumoEmbalagemContratoTest {

    @Mock
    private MvpNegocioResolver mvpNegocioResolver;
    @Mock
    private ProdutoJpaRepository produtoJpaRepository;
    @Mock
    private InsumoJpaRepository insumoJpaRepository;
    @Mock
    private FichaTecnicaJpaRepository fichaTecnicaJpaRepository;
    @Mock
    private FichaTecnicaItemJpaRepository fichaTecnicaItemJpaRepository;
    @Mock
    private FichaTecnicaRevisaoJpaRepository fichaTecnicaRevisaoJpaRepository;
    @Mock
    private FichaTecnicaItemRevisaoJpaRepository fichaTecnicaItemRevisaoJpaRepository;
    @Mock
    private TechnicalSheetCostCalculator technicalSheetCostCalculator;
    @Mock
    private FichaTecnicaComposicaoCostService composicaoCostService;

    @InjectMocks
    private FichaTecnicaService service;

    private NegocioEntity negocio;
    private ProdutoEntity produto;
    private UUID produtoId;
    private InsumoEntity farinha;
    private InsumoEntity celofane;
    private InsumoEntity fita;

    @BeforeEach
    void setUp() {
        negocio = new NegocioEntity();
        negocio.setId(UUID.randomUUID());

        produtoId = UUID.randomUUID();
        produto = new ProdutoEntity();
        produto.setId(produtoId);
        produto.setNegocio(negocio);
        produto.setNome("Bem-Casado");
        produto.setTipo(TipoProdutoBanco.RECEITA);
        produto.setRendimento(new BigDecimal("60"));

        farinha = insumo(TipoInsumo.INGREDIENTE, "Farinha de Trigo", UnidadeMedida.G);
        celofane = insumo(TipoInsumo.EMBALAGEM, "Papel Celofane", UnidadeMedida.UNIDADE);
        fita = insumo(TipoInsumo.EMBALAGEM, "Fita de Cetim", UnidadeMedida.UNIDADE);

        when(mvpNegocioResolver.resolveOrThrow()).thenReturn(negocio);
        when(produtoJpaRepository.findByIdAndNegocio_IdAndExcluidoEmIsNull(produtoId, negocio.getId()))
                .thenReturn(Optional.of(produto));
    }

    @Test
    void substituirEObter_preservaInsumoEmbalagemEQuantidades() {
        when(insumoJpaRepository.findByIdAndNegocio_IdAndExcluidoEmIsNull(farinha.getId(), negocio.getId()))
                .thenReturn(Optional.of(farinha));
        when(insumoJpaRepository.findByIdAndNegocio_IdAndExcluidoEmIsNull(celofane.getId(), negocio.getId()))
                .thenReturn(Optional.of(celofane));
        when(insumoJpaRepository.findByIdAndNegocio_IdAndExcluidoEmIsNull(fita.getId(), negocio.getId()))
                .thenReturn(Optional.of(fita));

        when(composicaoCostService.custoLinhaAoVivo(any(), eq(negocio.getId()), anySet()))
                .thenReturn(BigDecimal.ONE);
        when(technicalSheetCostCalculator.custoTotalMateriais(any())).thenReturn(new BigDecimal("45.60"));
        when(technicalSheetCostCalculator.custoUnitarioProducao(any(), any()))
                .thenReturn(new BigDecimal("0.76"));

        when(fichaTecnicaJpaRepository.findByNegocio_IdAndProduto_Id(negocio.getId(), produtoId))
                .thenReturn(Optional.empty());

        AtomicReference<FichaTecnicaEntity> fichaSalva = new AtomicReference<>();
        when(fichaTecnicaJpaRepository.save(any(FichaTecnicaEntity.class))).thenAnswer(inv -> {
            FichaTecnicaEntity f = inv.getArgument(0);
            if (f.getId() == null) {
                f.setId(UUID.randomUUID());
            }
            fichaSalva.set(f);
            return f;
        });

        List<FichaTecnicaItemEntity> itensPersistidos = new ArrayList<>();
        when(fichaTecnicaItemJpaRepository.save(any(FichaTecnicaItemEntity.class))).thenAnswer(inv -> {
            FichaTecnicaItemEntity item = inv.getArgument(0);
            itensPersistidos.add(item);
            return item;
        });
        when(fichaTecnicaRevisaoJpaRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(fichaTecnicaItemRevisaoJpaRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        // Cliente pode enviar tipoItem INSUMO para embalagem — backend reclassifica pelo catálogo.
        FichaTecnicaUpsertRequest request = new FichaTecnicaUpsertRequest(List.of(
                new FichaTecnicaItemRequest(TipoItemComposicao.INSUMO, farinha.getId(), null, new BigDecimal("500")),
                new FichaTecnicaItemRequest(TipoItemComposicao.INSUMO, celofane.getId(), null, new BigDecimal("60")),
                new FichaTecnicaItemRequest(TipoItemComposicao.EMBALAGEM, fita.getId(), null, new BigDecimal("6"))
        ));

        FichaTecnicaResponse putResponse = service.substituir(produtoId, request);

        assertEquals(3, putResponse.itens().size());
        assertEquals(1, putResponse.itens().stream().filter(i -> i.tipoItem() == TipoItemComposicao.INSUMO).count());
        assertEquals(2, putResponse.itens().stream().filter(i -> i.tipoItem() == TipoItemComposicao.EMBALAGEM).count());

        assertEquals(0, qty(putResponse, "Farinha de Trigo").compareTo(new BigDecimal("500")));
        assertEquals(0, qty(putResponse, "Papel Celofane").compareTo(new BigDecimal("60")));
        assertEquals(0, qty(putResponse, "Fita de Cetim").compareTo(new BigDecimal("6")));

        assertEquals(3, itensPersistidos.size());
        assertTrue(itensPersistidos.stream().noneMatch(i ->
                i.getTipoItem() == TipoItemComposicao.EMBALAGEM
                        && i.getQuantidade().compareTo(BigDecimal.ONE) == 0
                        && (i.getInsumo().getId().equals(celofane.getId()) || i.getInsumo().getId().equals(fita.getId()))
        ));

        // GET após persistência
        when(fichaTecnicaJpaRepository.findByNegocio_IdAndProduto_Id(negocio.getId(), produtoId))
                .thenReturn(Optional.of(fichaSalva.get()));
        when(fichaTecnicaItemJpaRepository.findAllByFichaTecnica_IdOrderByOrdemAsc(fichaSalva.get().getId()))
                .thenReturn(itensPersistidos);

        FichaTecnicaResponse getResponse = service.obter(produtoId);
        assertEquals(3, getResponse.itens().size());
        assertEquals(1, getResponse.itens().stream().filter(i -> i.tipoItem() == TipoItemComposicao.INSUMO).count());
        assertEquals(2, getResponse.itens().stream().filter(i -> i.tipoItem() == TipoItemComposicao.EMBALAGEM).count());
        assertEquals(0, qty(getResponse, "Farinha de Trigo").compareTo(new BigDecimal("500")));
        assertEquals(0, qty(getResponse, "Papel Celofane").compareTo(new BigDecimal("60")));
        assertEquals(0, qty(getResponse, "Fita de Cetim").compareTo(new BigDecimal("6")));

        // Sem duplicar vínculo
        long idsUnicos = getResponse.itens().stream().map(FichaTecnicaResponse.Item::insumoId).distinct().count();
        assertEquals(3, idsUnicos);
    }

    private InsumoEntity insumo(TipoInsumo tipo, String nome, UnidadeMedida und) {
        InsumoEntity e = new InsumoEntity();
        e.setId(UUID.randomUUID());
        e.setNegocio(negocio);
        e.setNome(nome);
        e.setTipo(tipo);
        e.setUnidadeMedida(und);
        e.setAtivo(true);
        e.setPrecoLote(BigDecimal.ONE);
        e.setQuantidadeLote(BigDecimal.ONE);
        e.setPrecoUnitarioCalculado(BigDecimal.ONE);
        return e;
    }

    private static BigDecimal qty(FichaTecnicaResponse response, String nome) {
        return response.itens().stream()
                .filter(i -> nome.equals(i.nome()))
                .map(FichaTecnicaResponse.Item::quantidade)
                .findFirst()
                .orElseThrow();
    }
}
