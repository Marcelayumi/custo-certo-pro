package com.custocerto.application.service;

import com.custocerto.application.dto.CanalVendaCreateRequest;
import com.custocerto.application.mapper.CanalVendaMapper;
import com.custocerto.domain.model.TipoCanalVenda;
import com.custocerto.exception.BusinessException;
import com.custocerto.infrastructure.persistence.entity.CanalVendaEntity;
import com.custocerto.infrastructure.persistence.entity.NegocioEntity;
import com.custocerto.infrastructure.persistence.repository.CanalVendaJpaRepository;
import com.custocerto.infrastructure.persistence.repository.ProdutoPrecoCanalJpaRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.Query;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CanalVendaServiceTest {

    @Mock
    private MvpNegocioResolver mvpNegocioResolver;
    @Mock
    private CanalVendaJpaRepository canalVendaJpaRepository;
    @Mock
    private ProdutoPrecoCanalJpaRepository produtoPrecoCanalJpaRepository;
    @Mock
    private CanalVendaMapper canalVendaMapper;
    @Mock
    private PrecoCanalCalculator precoCanalCalculator;
    @Mock
    private EntityManager entityManager;
    @Mock
    private Query lockQuery;

    @InjectMocks
    private CanalVendaService service;

    private NegocioEntity negocio;

    @BeforeEach
    void setUp() {
        negocio = new NegocioEntity();
        negocio.setId(UUID.randomUUID());
        when(mvpNegocioResolver.resolveOrThrow()).thenReturn(negocio);
    }

    @Test
    void listarGarantindoPadroes_quandoJaExistemCanais_naoCriaNemTrava() {
        when(canalVendaJpaRepository.countByNegocio_IdAndExcluidoEmIsNull(negocio.getId())).thenReturn(4L);
        when(canalVendaJpaRepository.findAllByNegocio_IdAndExcluidoEmIsNullOrderByNomeAsc(negocio.getId()))
                .thenReturn(List.of());

        service.listarGarantindoPadroes();

        verify(entityManager, never()).createNativeQuery(any());
        verify(canalVendaJpaRepository, never()).saveAndFlush(any());
    }

    @Test
    void listarGarantindoPadroes_quandoVazio_criaQuatroCanaisPadrao() {
        when(canalVendaJpaRepository.countByNegocio_IdAndExcluidoEmIsNull(negocio.getId()))
                .thenReturn(0L, 0L);
        when(entityManager.createNativeQuery(any())).thenReturn(lockQuery);
        when(lockQuery.setParameter(eq("negocioId"), eq(negocio.getId()))).thenReturn(lockQuery);
        when(lockQuery.getSingleResult()).thenReturn(null);
        when(canalVendaJpaRepository.existsByNegocio_IdAndNomeIgnoreCaseAndExcluidoEmIsNull(eq(negocio.getId()), any()))
                .thenReturn(false);
        when(canalVendaMapper.toNewEntity(any(), any(), any(), any(), eq(true), eq(negocio), any(), any()))
                .thenAnswer(invocation -> {
                    CanalVendaEntity entity = new CanalVendaEntity();
                    entity.setId(invocation.getArgument(7));
                    entity.setNome(invocation.getArgument(0));
                    return entity;
                });
        when(canalVendaJpaRepository.saveAndFlush(any())).thenAnswer(invocation -> invocation.getArgument(0));
        when(canalVendaJpaRepository.findAllByNegocio_IdAndExcluidoEmIsNullOrderByNomeAsc(negocio.getId()))
                .thenReturn(List.of());

        service.listarGarantindoPadroes();

        ArgumentCaptor<CanalVendaEntity> captor = ArgumentCaptor.forClass(CanalVendaEntity.class);
        verify(canalVendaJpaRepository, times(4)).saveAndFlush(captor.capture());
        assertEquals(
                List.of("iFood", "Delivery", "Cartão de Crédito", "Cartão de Débito"),
                captor.getAllValues().stream().map(CanalVendaEntity::getNome).toList()
        );
    }

    @Test
    void listarGarantindoPadroes_aposLockSeOutraTxJaCriou_naoDuplica() {
        when(canalVendaJpaRepository.countByNegocio_IdAndExcluidoEmIsNull(negocio.getId()))
                .thenReturn(0L, 4L);
        when(entityManager.createNativeQuery(any())).thenReturn(lockQuery);
        when(lockQuery.setParameter(eq("negocioId"), eq(negocio.getId()))).thenReturn(lockQuery);
        when(lockQuery.getSingleResult()).thenReturn(null);
        when(canalVendaJpaRepository.findAllByNegocio_IdAndExcluidoEmIsNullOrderByNomeAsc(negocio.getId()))
                .thenReturn(List.of());

        service.listarGarantindoPadroes();

        verify(canalVendaJpaRepository, never()).saveAndFlush(any());
    }

    @Test
    void criar_quandoNomeJaExiste_lancaConflito() {
        when(canalVendaMapper.resolverNome(any(CanalVendaCreateRequest.class))).thenReturn("iFood");
        when(canalVendaJpaRepository.existsByNegocio_IdAndNomeIgnoreCaseAndExcluidoEmIsNull(negocio.getId(), "iFood"))
                .thenReturn(true);

        CanalVendaCreateRequest request = new CanalVendaCreateRequest(
                TipoCanalVenda.IFOOD,
                "iFood",
                BigDecimal.ZERO,
                BigDecimal.ZERO,
                true
        );

        BusinessException ex = assertThrows(BusinessException.class, () -> service.criar(request));
        assertEquals("CANAL_NOME_DUPLICADO", ex.getCode());
        assertEquals(HttpStatus.CONFLICT, ex.getStatus());
        verify(canalVendaJpaRepository, never()).saveAndFlush(any());
    }
}
