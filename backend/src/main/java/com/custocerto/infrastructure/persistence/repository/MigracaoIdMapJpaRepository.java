package com.custocerto.infrastructure.persistence.repository;

import com.custocerto.domain.migracao.MigracaoEntidade;
import com.custocerto.infrastructure.persistence.entity.MigracaoIdMapEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface MigracaoIdMapJpaRepository extends JpaRepository<MigracaoIdMapEntity, UUID> {

    List<MigracaoIdMapEntity> findAllByNegocio_Id(UUID negocioId);

    List<MigracaoIdMapEntity> findAllByNegocio_IdAndEntidade(UUID negocioId, MigracaoEntidade entidade);

    Optional<MigracaoIdMapEntity> findByNegocio_IdAndEntidadeAndSupabaseId(
            UUID negocioId,
            MigracaoEntidade entidade,
            UUID supabaseId
    );

    Optional<MigracaoIdMapEntity> findByNegocio_IdAndEntidadeAndJavaId(
            UUID negocioId,
            MigracaoEntidade entidade,
            UUID javaId
    );

    boolean existsByNegocio_IdAndEntidadeAndSupabaseId(UUID negocioId, MigracaoEntidade entidade, UUID supabaseId);
}
