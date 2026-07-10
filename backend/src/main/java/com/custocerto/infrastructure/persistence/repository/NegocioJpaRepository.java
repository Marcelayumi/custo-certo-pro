package com.custocerto.infrastructure.persistence.repository;

import com.custocerto.infrastructure.persistence.entity.NegocioEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface NegocioJpaRepository extends JpaRepository<NegocioEntity, UUID> {

    Optional<NegocioEntity> findByOwnerSubjectAndExcluidoEmIsNull(String ownerSubject);

    Optional<NegocioEntity> findByIdAndExcluidoEmIsNull(UUID id);
}
