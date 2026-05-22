package com.custocerto.infrastructure.persistence.repository;

import com.custocerto.infrastructure.persistence.entity.FichaTecnicaRevisaoEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface FichaTecnicaRevisaoJpaRepository extends JpaRepository<FichaTecnicaRevisaoEntity, UUID> {
}
