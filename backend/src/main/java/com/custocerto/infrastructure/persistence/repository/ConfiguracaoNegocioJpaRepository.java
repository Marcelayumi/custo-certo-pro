package com.custocerto.infrastructure.persistence.repository;

import com.custocerto.infrastructure.persistence.entity.ConfiguracaoNegocioEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface ConfiguracaoNegocioJpaRepository extends JpaRepository<ConfiguracaoNegocioEntity, UUID> {

    @Query("SELECT c FROM ConfiguracaoNegocioEntity c JOIN FETCH c.negocio n WHERE c.negocioId = :negocioId")
    Optional<ConfiguracaoNegocioEntity> findByIdWithNegocio(@Param("negocioId") UUID negocioId);
}
