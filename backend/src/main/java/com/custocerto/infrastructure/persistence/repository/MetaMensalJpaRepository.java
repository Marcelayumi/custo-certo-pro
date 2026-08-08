package com.custocerto.infrastructure.persistence.repository;

import com.custocerto.infrastructure.persistence.entity.MetaMensalEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface MetaMensalJpaRepository extends JpaRepository<MetaMensalEntity, UUID> {

    Optional<MetaMensalEntity> findByNegocio_IdAndMes(UUID negocioId, String mes);
}
