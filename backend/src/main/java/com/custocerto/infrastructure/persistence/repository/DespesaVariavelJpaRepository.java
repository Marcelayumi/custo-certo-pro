package com.custocerto.infrastructure.persistence.repository;

import com.custocerto.infrastructure.persistence.entity.DespesaVariavelEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface DespesaVariavelJpaRepository extends JpaRepository<DespesaVariavelEntity, UUID> {

    Optional<DespesaVariavelEntity> findByIdAndNegocio_Id(UUID id, UUID negocioId);

    List<DespesaVariavelEntity> findAllByNegocio_IdAndDataCompetenciaBetweenOrderByDataCompetenciaDescCriadoEmDesc(
            UUID negocioId,
            LocalDate dataInicio,
            LocalDate dataFim
    );
}
