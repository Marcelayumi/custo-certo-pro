package com.custocerto.infrastructure.persistence.repository;

import com.custocerto.infrastructure.persistence.entity.ProdutoEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ProdutoJpaRepository extends JpaRepository<ProdutoEntity, UUID> {

    List<ProdutoEntity> findAllByNegocio_IdAndExcluidoEmIsNullOrderByNomeAsc(UUID negocioId);

    Optional<ProdutoEntity> findByIdAndNegocio_IdAndExcluidoEmIsNull(UUID id, UUID negocioId);
}
