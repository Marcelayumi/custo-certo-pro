package com.custocerto.infrastructure.persistence.repository;

import com.custocerto.infrastructure.persistence.entity.InsumoEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface InsumoJpaRepository extends JpaRepository<InsumoEntity, UUID> {

    List<InsumoEntity> findAllByNegocio_IdAndExcluidoEmIsNullOrderByNomeAsc(UUID negocioId);

    Optional<InsumoEntity> findByIdAndNegocio_IdAndExcluidoEmIsNull(UUID id, UUID negocioId);
}
