package com.custocerto.application.service;

import com.custocerto.application.dto.AuthResponse;
import com.custocerto.application.dto.AuthUserResponse;
import com.custocerto.application.dto.LoginRequest;
import com.custocerto.application.dto.RegisterRequest;
import com.custocerto.exception.BusinessException;
import com.custocerto.infrastructure.persistence.entity.UsuarioAppEntity;
import com.custocerto.infrastructure.persistence.repository.UsuarioAppJpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.Locale;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
public class AuthService {

    /** ~2 MB de arquivo → data URL base64 cabe com folga. */
    private static final int MAX_FOTO_DATA_URL_CHARS = 2_800_000;
    private static final Pattern FOTO_DATA_URL = Pattern.compile(
            "^data:image/(png|jpe?g|webp|gif);base64,",
            Pattern.CASE_INSENSITIVE
    );

    private final UsuarioAppJpaRepository usuarioAppJpaRepository;
    private final NegocioBootstrapService negocioBootstrapService;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(
            UsuarioAppJpaRepository usuarioAppJpaRepository,
            NegocioBootstrapService negocioBootstrapService,
            PasswordEncoder passwordEncoder,
            JwtService jwtService
    ) {
        this.usuarioAppJpaRepository = usuarioAppJpaRepository;
        this.negocioBootstrapService = negocioBootstrapService;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String email = normalizeEmail(request.email());

        PasswordPolicyValidator.assertValid(request.senha());

        if (usuarioAppJpaRepository.existsByEmailIgnoreCase(email)) {
            throw new BusinessException(
                    "EMAIL_JA_CADASTRADO",
                    "Este e-mail já está cadastrado.",
                    HttpStatus.CONFLICT
            );
        }

        UUID userId = UUID.randomUUID();
        var negocioResult = negocioBootstrapService.findOrCreateForOwnerSubject(userId.toString());
        OffsetDateTime now = OffsetDateTime.now();

        UsuarioAppEntity usuario = new UsuarioAppEntity();
        usuario.setId(userId);
        usuario.setEmail(email);
        usuario.setSenhaHash(passwordEncoder.encode(request.senha()));
        usuario.setNome(request.nome().trim());
        usuario.setNegocioId(negocioResult.negocio().getId());
        usuario.setAtivo(true);
        usuario.setCriadoEm(now);
        usuario.setAtualizadoEm(now);
        usuarioAppJpaRepository.save(usuario);

        return jwtService.buildAuthResponse(usuario);
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        String email = normalizeEmail(request.email());

        UsuarioAppEntity usuario = usuarioAppJpaRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> invalidCredentials());

        if (!usuario.isAtivo()) {
            throw new BusinessException(
                    "USUARIO_INATIVO",
                    "Conta desativada. Entre em contato com o suporte.",
                    HttpStatus.FORBIDDEN
            );
        }

        if (!passwordEncoder.matches(request.senha(), usuario.getSenhaHash())) {
            throw invalidCredentials();
        }

        return jwtService.buildAuthResponse(usuario);
    }

    @Transactional(readOnly = true)
    public AuthUserResponse me(UUID userId) {
        return jwtService.toUserResponse(requireUsuarioAtivo(userId));
    }

    @Transactional
    public AuthUserResponse atualizarFotoPerfil(UUID userId, String dataUrl) {
        String normalizado = validarDataUrlFoto(dataUrl);
        UsuarioAppEntity usuario = requireUsuarioAtivo(userId);
        usuario.setFotoPerfil(normalizado);
        usuario.setAtualizadoEm(OffsetDateTime.now());
        usuarioAppJpaRepository.save(usuario);
        return jwtService.toUserResponse(usuario);
    }

    @Transactional
    public AuthUserResponse removerFotoPerfil(UUID userId) {
        UsuarioAppEntity usuario = requireUsuarioAtivo(userId);
        usuario.setFotoPerfil(null);
        usuario.setAtualizadoEm(OffsetDateTime.now());
        usuarioAppJpaRepository.save(usuario);
        return jwtService.toUserResponse(usuario);
    }

    private UsuarioAppEntity requireUsuarioAtivo(UUID userId) {
        UsuarioAppEntity usuario = usuarioAppJpaRepository.findById(userId)
                .orElseThrow(() -> new BusinessException(
                        "USUARIO_NAO_ENCONTRADO",
                        "Usuário não encontrado.",
                        HttpStatus.NOT_FOUND
                ));

        if (!usuario.isAtivo()) {
            throw new BusinessException(
                    "USUARIO_INATIVO",
                    "Conta desativada.",
                    HttpStatus.FORBIDDEN
            );
        }
        return usuario;
    }

    static String validarDataUrlFoto(String dataUrl) {
        if (dataUrl == null || dataUrl.isBlank()) {
            throw new BusinessException(
                    "FOTO_INVALIDA",
                    "Envie uma imagem válida (PNG, JPG, WEBP ou GIF).",
                    HttpStatus.BAD_REQUEST
            );
        }
        String trimmed = dataUrl.trim();
        if (trimmed.length() > MAX_FOTO_DATA_URL_CHARS) {
            throw new BusinessException(
                    "FOTO_MUITO_GRANDE",
                    "Use um arquivo de até 2 MB.",
                    HttpStatus.BAD_REQUEST
            );
        }
        if (!FOTO_DATA_URL.matcher(trimmed).find()) {
            throw new BusinessException(
                    "FOTO_INVALIDA",
                    "Envie uma imagem válida (PNG, JPG, WEBP ou GIF).",
                    HttpStatus.BAD_REQUEST
            );
        }
        return trimmed;
    }

    private static String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private static BusinessException invalidCredentials() {
        return new BusinessException(
                "CREDENCIAIS_INVALIDAS",
                "E-mail ou senha inválidos.",
                HttpStatus.UNAUTHORIZED
        );
    }
}
