package com.custocerto.application.service;

import com.custocerto.application.dto.LoginRequest;
import com.custocerto.application.dto.RegisterRequest;
import com.custocerto.config.MvpTenantProperties;
import com.custocerto.exception.BusinessException;
import com.custocerto.infrastructure.persistence.entity.NegocioEntity;
import com.custocerto.infrastructure.persistence.entity.UsuarioAppEntity;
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
                        new com.custocerto.application.dto.AuthUserResponse(
                                UUID.randomUUID(), "novo@test.com", "Novo Usuário", UUID.randomUUID(), null))
        );

        authService.register(new RegisterRequest("novo@test.com", "Abcdef1!", "Novo Usuário"));

        ArgumentCaptor<com.custocerto.infrastructure.persistence.entity.UsuarioAppEntity> captor =
                ArgumentCaptor.forClass(com.custocerto.infrastructure.persistence.entity.UsuarioAppEntity.class);
        verify(usuarioAppJpaRepository).save(captor.capture());

        assertEquals("novo@test.com", captor.getValue().getEmail());
        assertTrue(passwordEncoder.matches("Abcdef1!", captor.getValue().getSenhaHash()));
        assertNotNull(captor.getValue().getNegocioId());
    }

    @Test
    void register_rejeitaSenhaFraca() {
        assertThrows(BusinessException.class, () ->
                authService.register(new RegisterRequest("novo@test.com", "12345678", "Novo Usuário")));
    }

    @Test
    void login_credenciaisInvalidas() {
        when(usuarioAppJpaRepository.findByEmailIgnoreCase("user@test.com")).thenReturn(Optional.empty());

        assertThrows(BusinessException.class, () ->
                authService.login(new LoginRequest("user@test.com", "errada")));
    }

    @Test
    void atualizarFotoPerfil_salvaDataUrl() {
        UUID userId = UUID.randomUUID();
        UsuarioAppEntity usuario = new UsuarioAppEntity();
        usuario.setId(userId);
        usuario.setEmail("user@test.com");
        usuario.setNome("User");
        usuario.setNegocioId(UUID.randomUUID());
        usuario.setAtivo(true);
        usuario.setSenhaHash("hash");
        usuario.setCriadoEm(java.time.OffsetDateTime.now());
        usuario.setAtualizadoEm(java.time.OffsetDateTime.now());

        when(usuarioAppJpaRepository.findById(userId)).thenReturn(Optional.of(usuario));
        when(usuarioAppJpaRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(jwtService.toUserResponse(any())).thenAnswer(inv -> {
            UsuarioAppEntity u = inv.getArgument(0);
            return new com.custocerto.application.dto.AuthUserResponse(
                    u.getId(), u.getEmail(), u.getNome(), u.getNegocioId(), u.getFotoPerfil());
        });

        String dataUrl = "data:image/png;base64,iVBORw0KGgo=";
        var response = authService.atualizarFotoPerfil(userId, dataUrl);

        assertEquals(dataUrl, response.fotoUrl());
        assertEquals(dataUrl, usuario.getFotoPerfil());
    }

    @Test
    void validarDataUrlFoto_rejeitaFormatoInvalido() {
        assertThrows(BusinessException.class, () ->
                AuthService.validarDataUrlFoto("https://example.com/foto.png"));
    }
}
