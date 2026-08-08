package com.custocerto.infrastructure.persistence.repository;

import com.custocerto.infrastructure.persistence.entity.CanalVendaEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CanalVendaJpaRepository extends JpaRepository<CanalVendaEntity, UUID> {

    List<CanalVendaEntity> findAllByNegocio_IdAndExcluidoEmIsNullOrderByNomeAsc(UUID negocioId);

    Optional<CanalVendaEntity> findByIdAndNegocio_IdAndExcluidoEmIsNull(UUID id, UUID negocioId);

    long countByNegocio_IdAndExcluidoEmIsNull(UUID negocioId);

    boolean existsByNegocio_IdAndNomeIgnoreCaseAndExcluidoEmIsNull(UUID negocioId, String nome);

    boolean existsByNegocio_IdAndNomeIgnoreCaseAndExcluidoEmIsNullAndIdNot(
            UUID negocioId,
            String nome,
            UUID id
    );
}
