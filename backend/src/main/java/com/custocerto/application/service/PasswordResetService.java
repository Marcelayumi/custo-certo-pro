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
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.UUID;

@Service
public class PasswordResetService {

    private static final String GENERIC_FORGOT_MESSAGE =
            "Se o e-mail existir, enviaremos um link para redefinir sua senha.";

    private final UsuarioAppJpaRepository usuarioAppJpaRepository;
    private final PasswordResetTokenJpaRepository passwordResetTokenJpaRepository;
    private final PasswordEncoder passwordEncoder;
    private final EmailSender emailSender;
    private final AppProperties appProperties;
    private final PasswordResetProperties passwordResetProperties;

    public PasswordResetService(
            UsuarioAppJpaRepository usuarioAppJpaRepository,
            PasswordResetTokenJpaRepository passwordResetTokenJpaRepository,
            PasswordEncoder passwordEncoder,
            EmailSender emailSender,
            AppProperties appProperties,
            PasswordResetProperties passwordResetProperties
    ) {
        this.usuarioAppJpaRepository = usuarioAppJpaRepository;
        this.passwordResetTokenJpaRepository = passwordResetTokenJpaRepository;
        this.passwordEncoder = passwordEncoder;
        this.emailSender = emailSender;
        this.appProperties = appProperties;
        this.passwordResetProperties = passwordResetProperties;
    }

    @Transactional
    public String forgotPassword(ForgotPasswordRequest request) {
        String email = normalizeEmail(request.email());
        usuarioAppJpaRepository.findByEmailIgnoreCase(email)
                .filter(UsuarioAppEntity::isAtivo)
                .ifPresent(this::createAndSendResetToken);

        return GENERIC_FORGOT_MESSAGE;
    }

    @Transactional
    public void resetPassword(ResetPasswordRequest request) {
        String tokenHash = PasswordResetTokenHasher.hashToken(request.token().trim());

        PasswordResetTokenEntity token = passwordResetTokenJpaRepository
                .findByTokenHashAndUsadoEmIsNull(tokenHash)
                .orElseThrow(() -> invalidOrExpiredToken());

        if (token.getExpiraEm().isBefore(OffsetDateTime.now())) {
            throw invalidOrExpiredToken();
        }

        UsuarioAppEntity usuario = usuarioAppJpaRepository.findById(token.getUsuarioId())
                .orElseThrow(() -> invalidOrExpiredToken());

        if (!usuario.isAtivo()) {
            throw new BusinessException(
                    "USUARIO_INATIVO",
                    "Conta desativada. Entre em contato com o suporte.",
                    HttpStatus.FORBIDDEN
            );
        }

        OffsetDateTime now = OffsetDateTime.now();
        usuario.setSenhaHash(passwordEncoder.encode(request.senha()));
        usuario.setAtualizadoEm(now);
        usuarioAppJpaRepository.save(usuario);

        token.setUsadoEm(now);
        passwordResetTokenJpaRepository.save(token);
        passwordResetTokenJpaRepository.deleteByUsuarioIdAndUsadoEmIsNull(usuario.getId());
    }

    private void createAndSendResetToken(UsuarioAppEntity usuario) {
        passwordResetTokenJpaRepository.deleteByUsuarioIdAndUsadoEmIsNull(usuario.getId());

        String rawToken = PasswordResetTokenHasher.generateRawToken();
        OffsetDateTime now = OffsetDateTime.now();

        PasswordResetTokenEntity token = new PasswordResetTokenEntity();
        token.setId(UUID.randomUUID());
        token.setUsuarioId(usuario.getId());
        token.setTokenHash(PasswordResetTokenHasher.hashToken(rawToken));
        token.setExpiraEm(now.plus(passwordResetProperties.tokenExpiration()));
        token.setCriadoEm(now);
        passwordResetTokenJpaRepository.save(token);

        String resetLink = buildResetLink(rawToken);
        emailSender.sendPasswordResetEmail(usuario.getEmail(), resetLink);
    }

    private String buildResetLink(String rawToken) {
        String base = appProperties.frontendBaseUrl().trim().replaceAll("/$", "");
        return base + "/resetar-senha?token=" + rawToken;
    }

    private static String normalizeEmail(String email) {
        return email.trim().toLowerCase();
    }

    private static BusinessException invalidOrExpiredToken() {
        return new BusinessException(
                "TOKEN_INVALIDO",
                "Link inválido ou expirado. Solicite um novo.",
                HttpStatus.BAD_REQUEST
        );
    }
}
