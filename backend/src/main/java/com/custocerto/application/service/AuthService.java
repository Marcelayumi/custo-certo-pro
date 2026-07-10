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
import java.util.UUID;

@Service
public class AuthService {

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

        return jwtService.toUserResponse(usuario);
    }

    private static String normalizeEmail(String email) {
        return email.trim().toLowerCase();
    }

    private static BusinessException invalidCredentials() {
        return new BusinessException(
                "CREDENCIAIS_INVALIDAS",
                "E-mail ou senha inválidos.",
                HttpStatus.UNAUTHORIZED
        );
    }
}
