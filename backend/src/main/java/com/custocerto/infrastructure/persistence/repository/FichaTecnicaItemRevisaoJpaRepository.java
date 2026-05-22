package com.custocerto.infrastructure.persistence.repository;

import com.custocerto.infrastructure.persistence.entity.FichaTecnicaItemRevisaoEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface FichaTecnicaItemRevisaoJpaRepository extends JpaRepository<FichaTecnicaItemRevisaoEntity, UUID> {
}
