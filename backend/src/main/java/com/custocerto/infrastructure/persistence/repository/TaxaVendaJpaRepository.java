package com.custocerto.infrastructure.persistence.repository;

import com.custocerto.infrastructure.persistence.entity.TaxaVendaEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TaxaVendaJpaRepository extends JpaRepository<TaxaVendaEntity, UUID> {

    List<TaxaVendaEntity> findAllByNegocio_IdAndExcluidoEmIsNullOrderByNomeAsc(UUID negocioId);

    Optional<TaxaVendaEntity> findByIdAndNegocio_IdAndExcluidoEmIsNull(UUID id, UUID negocioId);
}
