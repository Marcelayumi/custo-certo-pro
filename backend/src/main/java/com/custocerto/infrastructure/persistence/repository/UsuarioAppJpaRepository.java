package com.custocerto.infrastructure.persistence.repository;

import com.custocerto.infrastructure.persistence.entity.UsuarioAppEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface UsuarioAppJpaRepository extends JpaRepository<UsuarioAppEntity, UUID> {

    Optional<UsuarioAppEntity> findByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCase(String email);

    Optional<UsuarioAppEntity> findByIdAndNegocioIdAndAtivoTrue(UUID id, UUID negocioId);
}
