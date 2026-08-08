package com.custocerto.application.service;

import com.custocerto.application.dto.ProdutoPrecosCanalResponse;
import com.custocerto.application.mapper.ProdutoPrecoCanalMapper;
import com.custocerto.infrastructure.persistence.entity.CanalVendaEntity;
import com.custocerto.infrastructure.persistence.entity.NegocioEntity;
import com.custocerto.infrastructure.persistence.entity.ProdutoEntity;
import com.custocerto.infrastructure.persistence.repository.CanalVendaJpaRepository;
import com.custocerto.infrastructure.persistence.repository.ProdutoJpaRepository;
import com.custocerto.infrastructure.persistence.repository.ProdutoPrecoCanalJpaRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProdutoPrecoCanalServiceTest {

    @Mock
    private MvpNegocioResolver mvpNegocioResolver;
    @Mock
    private ProdutoJpaRepository produtoJpaRepository;
    @Mock
    private CanalVendaJpaRepository canalVendaJpaRepository;
    @Mock
    private ProdutoPrecoCanalJpaRepository produtoPrecoCanalJpaRepository;
    @Mock
    private CanalVendaService canalVendaService;
    @Mock
    private PrecoCanalCalculator precoCanalCalculator;
    @Mock
    private ProdutoPrecoCanalMapper produtoPrecoCanalMapper;

    @InjectMocks
    private ProdutoPrecoCanalService service;

    @Test
    void listarPorProduto_precoBaseComPrecisaoAlta_normalizaSemErro() {
        UUID negocioId = UUID.randomUUID();
        UUID produtoId = UUID.randomUUID();

        NegocioEntity negocio = new NegocioEntity();
        negocio.setId(negocioId);

        ProdutoEntity produto = new ProdutoEntity();
        produto.setId(produtoId);
        produto.setPrecoVenda(new BigDecimal("20.00"));

        CanalVendaEntity canal = new CanalVendaEntity();
        canal.setId(UUID.randomUUID());
        canal.setAtivo(true);
        canal.setTaxaPercentual(BigDecimal.ZERO);
        canal.setTaxaFixa(BigDecimal.ZERO);

        when(mvpNegocioResolver.resolveOrThrow()).thenReturn(negocio);
        when(produtoJpaRepository.findByIdAndNegocio_IdAndExcluidoEmIsNull(produtoId, negocioId))
                .thenReturn(Optional.of(produto));
        when(canalVendaJpaRepository.findAllByNegocio_IdAndExcluidoEmIsNullOrderByNomeAsc(negocioId))
                .thenReturn(List.of(canal));
        when(produtoPrecoCanalJpaRepository
                .findAllByProduto_IdAndNegocio_IdAndExcluidoEmIsNullOrderByCanalVenda_NomeAsc(produtoId, negocioId))
                .thenReturn(List.of());
        when(precoCanalCalculator.calcularPrecoSugerido(any(), any(), any()))
                .thenReturn(new BigDecimal("52.8235"));
        when(produtoPrecoCanalMapper.toItemResponse(any(), any(), any()))
                .thenReturn(null);

        ProdutoPrecosCanalResponse response = service.listarPorProduto(
                produtoId,
                new BigDecimal("52.823456789012345")
        );

        assertEquals(0, response.precoBaseProduto().compareTo(new BigDecimal("52.8235")));
    }
}
