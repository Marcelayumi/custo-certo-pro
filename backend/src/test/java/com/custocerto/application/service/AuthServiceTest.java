package com.custocerto.application.service;

import com.custocerto.application.dto.LoginRequest;
import com.custocerto.application.dto.RegisterRequest;
import com.custocerto.config.MvpTenantProperties;
import com.custocerto.exception.BusinessException;
import com.custocerto.infrastructure.persistence.entity.NegocioEntity;
import com.custocerto.infrastructure.persistence.repository.ConfiguracaoNegocioJpaRepository;
import com.custocerto.infrastructure.persistence.repository.NegocioJpaRepository;
import com.custocerto.infrastructure.persistence.repository.UsuarioAppJpaRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private UsuarioAppJpaRepository usuarioAppJpaRepository;

    @Mock
    private NegocioJpaRepository negocioJpaRepository;

    @Mock
    private ConfiguracaoNegocioJpaRepository configuracaoNegocioJpaRepository;

    @Mock
    private JwtService jwtService;

    private AuthService authService;
    private final PasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

    @BeforeEach
    void setUp() {
        NegocioBootstrapService bootstrapService = new NegocioBootstrapService(
                new MvpTenantProperties("Meu Negócio"),
                negocioJpaRepository,
                configuracaoNegocioJpaRepository
        );
        authService = new AuthService(
                usuarioAppJpaRepository,
                bootstrapService,
                passwordEncoder,
                jwtService
        );
    }

    @Test
    void register_criaUsuarioComSenhaBcrypt() {
        when(usuarioAppJpaRepository.existsByEmailIgnoreCase("novo@test.com")).thenReturn(false);
        when(negocioJpaRepository.findByOwnerSubjectAndExcluidoEmIsNull(any())).thenReturn(Optional.empty());

        NegocioEntity negocio = new NegocioEntity();
        negocio.setId(UUID.randomUUID());
        when(negocioJpaRepository.save(any())).thenAnswer(invocation -> {
            NegocioEntity n = invocation.getArgument(0);
            if (n.getId() == null) {
                n.setId(UUID.randomUUID());
            }
            return n;
        });
        when(jwtService.buildAuthResponse(any())).thenReturn(
                new com.custocerto.application.dto.AuthResponse("token", "Bearer", 28800L,
                        new com.custocerto.application.dto.AuthUserResponse(UUID.randomUUID(), "novo@test.com", "Novo Usuário", UUID.randomUUID()))
        );

        authService.register(new RegisterRequest("novo@test.com", "senha123", "Novo Usuário"));

        ArgumentCaptor<com.custocerto.infrastructure.persistence.entity.UsuarioAppEntity> captor =
                ArgumentCaptor.forClass(com.custocerto.infrastructure.persistence.entity.UsuarioAppEntity.class);
        verify(usuarioAppJpaRepository).save(captor.capture());

        assertEquals("novo@test.com", captor.getValue().getEmail());
        assertTrue(passwordEncoder.matches("senha123", captor.getValue().getSenhaHash()));
        assertNotNull(captor.getValue().getNegocioId());
    }

    @Test
    void login_credenciaisInvalidas() {
        when(usuarioAppJpaRepository.findByEmailIgnoreCase("user@test.com")).thenReturn(Optional.empty());

        assertThrows(BusinessException.class, () ->
                authService.login(new LoginRequest("user@test.com", "errada")));
    }
}
