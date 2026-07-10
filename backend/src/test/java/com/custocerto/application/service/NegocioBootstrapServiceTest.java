package com.custocerto.application.service;

import com.custocerto.config.MvpTenantProperties;
import com.custocerto.infrastructure.persistence.entity.NegocioEntity;
import com.custocerto.infrastructure.persistence.repository.ConfiguracaoNegocioJpaRepository;
import com.custocerto.infrastructure.persistence.repository.NegocioJpaRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class NegocioBootstrapServiceTest {

    @Mock
    private NegocioJpaRepository negocioJpaRepository;

    @Mock
    private ConfiguracaoNegocioJpaRepository configuracaoNegocioJpaRepository;

    @Test
    void findOrCreateForOwnerSubject_criaNegocioParaSubjectInformado() {
        when(negocioJpaRepository.findByOwnerSubjectAndExcluidoEmIsNull("sub-b"))
                .thenReturn(Optional.empty());

        var properties = new MvpTenantProperties("Negócio Teste");
        NegocioBootstrapService service = new NegocioBootstrapService(
                properties, negocioJpaRepository, configuracaoNegocioJpaRepository);

        NegocioBootstrapResult result = service.findOrCreateForOwnerSubject("sub-b");

        assertTrue(result.criado());
        ArgumentCaptor<NegocioEntity> captor = ArgumentCaptor.forClass(NegocioEntity.class);
        verify(negocioJpaRepository).save(captor.capture());
        assertEquals("sub-b", captor.getValue().getOwnerSubject());
        assertEquals("Negócio Teste", captor.getValue().getNome());
    }
}
