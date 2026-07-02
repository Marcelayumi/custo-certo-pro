package com.custocerto.application.service;

import com.custocerto.application.dto.ForgotPasswordRequest;
import com.custocerto.application.dto.ResetPasswordRequest;
import com.custocerto.application.port.EmailSender;
import com.custocerto.config.AppProperties;
import com.custocerto.config.PasswordResetProperties;
import com.custocerto.exception.BusinessException;
import com.custocerto.infrastructure.persistence.entity.PasswordResetTokenEntity;
import com.custocerto.infrastructure.persistence.entity.UsuarioAppEntity;
import com.custocerto.infrastructure.persistence.repository.PasswordResetTokenJpaRepository;
import com.custocerto.infrastructure.persistence.repository.UsuarioAppJpaRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PasswordResetServiceTest {

    @Mock
    private UsuarioAppJpaRepository usuarioAppJpaRepository;

    @Mock
    private PasswordResetTokenJpaRepository passwordResetTokenJpaRepository;

    @Mock
    private EmailSender emailSender;

    private PasswordResetService passwordResetService;
    private final PasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

    @BeforeEach
    void setUp() {
        passwordResetService = new PasswordResetService(
                usuarioAppJpaRepository,
                passwordResetTokenJpaRepository,
                passwordEncoder,
                emailSender,
                new AppProperties("http://localhost:8081"),
                new PasswordResetProperties(Duration.ofHours(1))
        );
    }

    @Test
    void forgotPassword_emailInexistente_retornaMensagemGenericaSemEnviarEmail() {
        when(usuarioAppJpaRepository.findByEmailIgnoreCase("naoexiste@test.com")).thenReturn(Optional.empty());

        String message = passwordResetService.forgotPassword(new ForgotPasswordRequest("naoexiste@test.com"));

        assertEquals("Se o e-mail existir, enviaremos um link para redefinir sua senha.", message);
        verify(emailSender, never()).sendPasswordResetEmail(any(), any());
        verify(passwordResetTokenJpaRepository, never()).save(any());
    }

    @Test
    void forgotPassword_emailExistente_geraTokenInvalidaAnterioresEEnviaEmail() {
        UUID userId = UUID.randomUUID();
        UsuarioAppEntity usuario = usuarioAtivo(userId, "user@test.com");
        when(usuarioAppJpaRepository.findByEmailIgnoreCase("user@test.com")).thenReturn(Optional.of(usuario));

        passwordResetService.forgotPassword(new ForgotPasswordRequest("user@test.com"));

        verify(passwordResetTokenJpaRepository).deleteByUsuarioIdAndUsadoEmIsNull(userId);

        ArgumentCaptor<PasswordResetTokenEntity> captor = ArgumentCaptor.forClass(PasswordResetTokenEntity.class);
        verify(passwordResetTokenJpaRepository).save(captor.capture());

        assertEquals(userId, captor.getValue().getUsuarioId());
        assertNotNull(captor.getValue().getTokenHash());
        assertTrue(captor.getValue().getExpiraEm().isAfter(OffsetDateTime.now()));

        ArgumentCaptor<String> linkCaptor = ArgumentCaptor.forClass(String.class);
        verify(emailSender).sendPasswordResetEmail(eq("user@test.com"), linkCaptor.capture());
        assertTrue(linkCaptor.getValue().startsWith("http://localhost:8081/resetar-senha?token="));
    }

    @Test
    void resetPassword_tokenValido_atualizaSenhaEInvalidaToken() {
        String rawToken = PasswordResetTokenHasher.generateRawToken();
        UUID userId = UUID.randomUUID();
        UsuarioAppEntity usuario = usuarioAtivo(userId, "user@test.com");
        usuario.setSenhaHash(passwordEncoder.encode("antiga"));

        PasswordResetTokenEntity token = new PasswordResetTokenEntity();
        token.setId(UUID.randomUUID());
        token.setUsuarioId(userId);
        token.setTokenHash(PasswordResetTokenHasher.hashToken(rawToken));
        token.setExpiraEm(OffsetDateTime.now().plusHours(1));
        token.setCriadoEm(OffsetDateTime.now());

        when(passwordResetTokenJpaRepository.findByTokenHashAndUsadoEmIsNull(token.getTokenHash()))
                .thenReturn(Optional.of(token));
        when(usuarioAppJpaRepository.findById(userId)).thenReturn(Optional.of(usuario));

        passwordResetService.resetPassword(new ResetPasswordRequest(rawToken, "novaSenha123"));

        assertTrue(passwordEncoder.matches("novaSenha123", usuario.getSenhaHash()));
        assertNotNull(token.getUsadoEm());
        verify(passwordResetTokenJpaRepository).deleteByUsuarioIdAndUsadoEmIsNull(userId);
    }

    @Test
    void resetPassword_tokenInvalido_lancaErro() {
        assertThrows(BusinessException.class, () ->
                passwordResetService.resetPassword(new ResetPasswordRequest("token-invalido", "novaSenha123")));
    }

    private static UsuarioAppEntity usuarioAtivo(UUID userId, String email) {
        UsuarioAppEntity usuario = new UsuarioAppEntity();
        usuario.setId(userId);
        usuario.setEmail(email);
        usuario.setNome("Usuário Teste");
        usuario.setNegocioId(UUID.randomUUID());
        usuario.setAtivo(true);
        usuario.setCriadoEm(OffsetDateTime.now());
        usuario.setAtualizadoEm(OffsetDateTime.now());
        return usuario;
    }
}
