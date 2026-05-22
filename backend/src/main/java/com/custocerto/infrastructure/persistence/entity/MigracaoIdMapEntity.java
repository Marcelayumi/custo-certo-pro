package com.custocerto.infrastructure.persistence.entity;

import com.custocerto.domain.migracao.MigracaoEntidade;
import com.custocerto.domain.migracao.MigracaoMetodo;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "migracao_id_map")
@Getter
@Setter
@NoArgsConstructor
public class MigracaoIdMapEntity {

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "negocio_id", nullable = false)
    private NegocioEntity negocio;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 40)
    private MigracaoEntidade entidade;

    @Column(name = "supabase_id", nullable = false)
    private UUID supabaseId;

    @Column(name = "java_id", nullable = false)
    private UUID javaId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private MigracaoMetodo metodo;

    @Column(length = 64)
    private String checksum;

    @Column(name = "migrado_em", nullable = false)
    private OffsetDateTime migradoEm;
}
