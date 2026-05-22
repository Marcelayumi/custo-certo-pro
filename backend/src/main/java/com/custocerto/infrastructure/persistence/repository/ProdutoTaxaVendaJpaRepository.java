package com.custocerto.infrastructure.persistence.repository;

import com.custocerto.infrastructure.persistence.entity.ProdutoTaxaVendaEntity;
import com.custocerto.infrastructure.persistence.entity.ProdutoTaxaVendaPk;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ProdutoTaxaVendaJpaRepository extends JpaRepository<ProdutoTaxaVendaEntity, ProdutoTaxaVendaPk> {

    void deleteByIdProdutoId(UUID produtoId);

    List<ProdutoTaxaVendaEntity> findAllByIdProdutoIdOrderByCriadoEmAsc(UUID produtoId);
}
