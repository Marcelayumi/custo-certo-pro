package com.custocerto.infrastructure.persistence.repository;

import com.custocerto.infrastructure.persistence.entity.ProdutoPrecoCanalEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ProdutoPrecoCanalJpaRepository extends JpaRepository<ProdutoPrecoCanalEntity, UUID> {

    List<ProdutoPrecoCanalEntity> findAllByProduto_IdAndNegocio_IdAndExcluidoEmIsNullOrderByCanalVenda_NomeAsc(
            UUID produtoId,
            UUID negocioId
    );

    Optional<ProdutoPrecoCanalEntity> findByProduto_IdAndCanalVenda_IdAndNegocio_IdAndExcluidoEmIsNull(
            UUID produtoId,
            UUID canalVendaId,
            UUID negocioId
    );

    List<ProdutoPrecoCanalEntity> findAllByCanalVenda_IdAndNegocio_IdAndExcluidoEmIsNull(
            UUID canalVendaId,
            UUID negocioId
    );
}
