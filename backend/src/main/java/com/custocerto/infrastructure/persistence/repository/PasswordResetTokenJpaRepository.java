package com.custocerto.infrastructure.persistence.repository;

import com.custocerto.infrastructure.persistence.entity.PasswordResetTokenEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface PasswordResetTokenJpaRepository extends JpaRepository<PasswordResetTokenEntity, UUID> {

    Optional<PasswordResetTokenEntity> findByTokenHashAndUsadoEmIsNull(String tokenHash);

    void deleteByUsuarioIdAndUsadoEmIsNull(UUID usuarioId);
}
