package com.custocerto.infrastructure.persistence.repository;

import com.custocerto.infrastructure.persistence.entity.FichaTecnicaEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface FichaTecnicaJpaRepository extends JpaRepository<FichaTecnicaEntity, UUID> {

    Optional<FichaTecnicaEntity> findByNegocio_IdAndProduto_Id(UUID negocioId, UUID produtoId);

    boolean existsByProduto_IdAndNegocio_Id(UUID produtoId, UUID negocioId);

    @Query("""
            SELECT f FROM FichaTecnicaEntity f
            JOIN FETCH f.produto p
            WHERE f.negocio.id = :negocioId
            AND p.excluidoEm IS NULL
            ORDER BY p.nome ASC
            """)
    List<FichaTecnicaEntity> findAllByNegocio_IdWithProdutoOrderByProdutoNomeAsc(@Param("negocioId") UUID negocioId);
}
