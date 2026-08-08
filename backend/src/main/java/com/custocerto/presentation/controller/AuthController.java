package com.custocerto.presentation.controller;

import com.custocerto.application.dto.AuthResponse;
import com.custocerto.application.dto.AuthUserResponse;
import com.custocerto.application.dto.ForgotPasswordRequest;
import com.custocerto.application.dto.FotoPerfilUpdateRequest;
import com.custocerto.application.dto.LoginRequest;
import com.custocerto.application.dto.MessageResponse;
import com.custocerto.application.dto.RegisterRequest;
import com.custocerto.application.dto.ResetPasswordRequest;
import com.custocerto.application.service.AuthService;
import com.custocerto.application.service.PasswordResetService;
import com.custocerto.config.security.AuthenticatedUserHolder;
import com.custocerto.exception.BusinessException;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/auth")
@Tag(name = "Autenticação", description = "Cadastro, login e sessão JWT própria")
public class AuthController {

    private final AuthService authService;
    private final PasswordResetService passwordResetService;
    private final AuthenticatedUserHolder authenticatedUserHolder;

    public AuthController(
            AuthService authService,
            PasswordResetService passwordResetService,
            AuthenticatedUserHolder authenticatedUserHolder
    ) {
        this.authService = authService;
        this.passwordResetService = passwordResetService;
        this.authenticatedUserHolder = authenticatedUserHolder;
    }

    @PostMapping("/register")
    @Operation(summary = "Criar conta (usuário + negócio inicial)")
    public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.register(request));
    }

    @PostMapping("/login")
    @Operation(summary = "Login com e-mail e senha")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request) {
        return ResponseEntity.ok(authService.login(request));
    }

    @PostMapping("/forgot-password")
    @Operation(summary = "Solicitar link de redefinição de senha por e-mail")
    public ResponseEntity<MessageResponse> forgotPassword(@Valid @RequestBody ForgotPasswordRequest request) {
        String message = passwordResetService.forgotPassword(request);
        return ResponseEntity.ok(new MessageResponse(message));
    }

    @PostMapping("/reset-password")
    @Operation(summary = "Redefinir senha com token recebido por e-mail")
    public ResponseEntity<MessageResponse> resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
        passwordResetService.resetPassword(request);
        return ResponseEntity.ok(new MessageResponse("Senha alterada com sucesso."));
    }

    @GetMapping("/me")
    @Operation(summary = "Usuário autenticado atual")
    public ResponseEntity<AuthUserResponse> me() {
        return ResponseEntity.ok(authService.me(currentUserId()));
    }

    @PutMapping("/me/foto")
    @Operation(summary = "Atualizar foto de perfil (substitui a anterior)")
    public ResponseEntity<AuthUserResponse> atualizarFoto(@Valid @RequestBody FotoPerfilUpdateRequest request) {
        return ResponseEntity.ok(authService.atualizarFotoPerfil(currentUserId(), request.dataUrl()));
    }

    @DeleteMapping("/me/foto")
    @Operation(summary = "Remover foto de perfil")
    public ResponseEntity<AuthUserResponse> removerFoto() {
        return ResponseEntity.ok(authService.removerFotoPerfil(currentUserId()));
    }

    private UUID currentUserId() {
        var user = authenticatedUserHolder.getCurrentUser()
                .orElseThrow(() -> new BusinessException(
                        "NAO_AUTENTICADO",
                        "Usuário não autenticado.",
                        HttpStatus.UNAUTHORIZED
                ));
        return user.userId();
    }
}
