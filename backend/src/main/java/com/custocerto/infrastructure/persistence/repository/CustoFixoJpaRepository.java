package com.custocerto.infrastructure.persistence.repository;

import com.custocerto.infrastructure.persistence.entity.CustoFixoEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CustoFixoJpaRepository extends JpaRepository<CustoFixoEntity, UUID> {

    List<CustoFixoEntity> findAllByNegocio_IdAndExcluidoEmIsNullOrderByNomeAsc(UUID negocioId);

    List<CustoFixoEntity> findAllByNegocio_IdAndExcluidoEmIsNullAndAtivoTrueOrderByNomeAsc(UUID negocioId);

    long countByNegocio_IdAndExcluidoEmIsNullAndAtivoTrue(UUID negocioId);

    Optional<CustoFixoEntity> findByIdAndNegocio_IdAndExcluidoEmIsNull(UUID id, UUID negocioId);
}
