package com.custocerto.infrastructure.persistence.repository;

import com.custocerto.infrastructure.persistence.entity.FaturamentoDiarioEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface FaturamentoDiarioJpaRepository extends JpaRepository<FaturamentoDiarioEntity, UUID> {

    Optional<FaturamentoDiarioEntity> findByNegocio_IdAndDia(UUID negocioId, LocalDate dia);

    List<FaturamentoDiarioEntity> findAllByNegocio_IdAndDiaBetweenOrderByDiaAsc(
            UUID negocioId,
            LocalDate dataInicio,
            LocalDate dataFim
    );
}
