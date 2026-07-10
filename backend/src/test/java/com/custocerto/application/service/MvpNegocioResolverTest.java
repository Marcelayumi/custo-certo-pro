package com.custocerto.application.service;

import com.custocerto.config.security.AuthenticatedUser;
import com.custocerto.config.security.AuthenticatedUserHolder;
import com.custocerto.exception.BusinessException;
import com.custocerto.infrastructure.persistence.entity.NegocioEntity;
import com.custocerto.infrastructure.persistence.repository.NegocioJpaRepository;
import com.custocerto.infrastructure.persistence.repository.UsuarioAppJpaRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MvpNegocioResolverTest {

    @Mock
    private AuthenticatedUserHolder authenticatedUserHolder;

    @Mock
    private UsuarioAppJpaRepository usuarioAppJpaRepository;

    @Mock
    private NegocioJpaRepository negocioJpaRepository;

    @InjectMocks
    private MvpNegocioResolver resolver;

    @Test
    void resolveOrThrow_usaNegocioIdDoJwt() {
        UUID userId = UUID.randomUUID();
        UUID negocioId = UUID.randomUUID();
        AuthenticatedUser authUser = new AuthenticatedUser(userId, "a@test.com", negocioId);

        NegocioEntity negocio = new NegocioEntity();
        negocio.setId(negocioId);

        when(authenticatedUserHolder.getCurrentUser()).thenReturn(Optional.of(authUser));
        when(usuarioAppJpaRepository.findByIdAndNegocioIdAndAtivoTrue(userId, negocioId))
                .thenReturn(Optional.of(new com.custocerto.infrastructure.persistence.entity.UsuarioAppEntity()));
        when(negocioJpaRepository.findByIdAndExcluidoEmIsNull(negocioId)).thenReturn(Optional.of(negocio));

        assertEquals(negocio, resolver.resolveOrThrow());
    }

    @Test
    void resolveOrThrow_semJwt_lancaNaoAutenticado() {
        when(authenticatedUserHolder.getCurrentUser()).thenReturn(Optional.empty());

        BusinessException ex = assertThrows(BusinessException.class, resolver::resolveOrThrow);
        assertEquals("NAO_AUTENTICADO", ex.getCode());
        assertEquals(HttpStatus.UNAUTHORIZED, ex.getStatus());
        verify(negocioJpaRepository, never()).findByIdAndExcluidoEmIsNull(org.mockito.ArgumentMatchers.any());
    }
}
