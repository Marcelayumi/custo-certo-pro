package com.custocerto.application.migracao;

import com.custocerto.domain.migracao.MigracaoEntidade;
import com.custocerto.domain.migracao.MigracaoMetodo;
import com.custocerto.infrastructure.persistence.entity.MigracaoIdMapEntity;
import com.custocerto.infrastructure.persistence.entity.NegocioEntity;
import com.custocerto.infrastructure.persistence.repository.MigracaoIdMapJpaRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class MigracaoIdMapService {

    private final MigracaoIdMapJpaRepository migracaoIdMapJpaRepository;

    public MigracaoIdMapService(MigracaoIdMapJpaRepository migracaoIdMapJpaRepository) {
        this.migracaoIdMapJpaRepository = migracaoIdMapJpaRepository;
    }

    @Transactional(readOnly = true)
    public Optional<UUID> resolverJavaId(UUID negocioId, MigracaoEntidade entidade, UUID supabaseId) {
        return migracaoIdMapJpaRepository
                .findByNegocio_IdAndEntidadeAndSupabaseId(negocioId, entidade, supabaseId)
                .map(MigracaoIdMapEntity::getJavaId);
    }

    @Transactional(readOnly = true)
    public Map<UUID, UUID> mapaSupabaseParaJava(UUID negocioId, MigracaoEntidade entidade) {
        return migracaoIdMapJpaRepository.findAllByNegocio_IdAndEntidade(negocioId, entidade).stream()
                .collect(Collectors.toMap(MigracaoIdMapEntity::getSupabaseId, MigracaoIdMapEntity::getJavaId));
    }

    @Transactional
    public MigracaoIdMapEntity registrar(
            NegocioEntity negocio,
            MigracaoEntidade entidade,
            UUID supabaseId,
            UUID javaId,
            MigracaoMetodo metodo,
            String checksum
    ) {
        if (migracaoIdMapJpaRepository.existsByNegocio_IdAndEntidadeAndSupabaseId(
                negocio.getId(), entidade, supabaseId)) {
            return migracaoIdMapJpaRepository
                    .findByNegocio_IdAndEntidadeAndSupabaseId(negocio.getId(), entidade, supabaseId)
                    .orElseThrow();
        }
        MigracaoIdMapEntity entity = new MigracaoIdMapEntity();
        entity.setId(UUID.randomUUID());
        entity.setNegocio(negocio);
        entity.setEntidade(entidade);
        entity.setSupabaseId(supabaseId);
        entity.setJavaId(javaId);
        entity.setMetodo(metodo);
        entity.setChecksum(checksum);
        entity.setMigradoEm(OffsetDateTime.now());
        return migracaoIdMapJpaRepository.save(entity);
    }
}
