package com.custocerto.infrastructure.persistence.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.persistence.Version;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(
        name = "meta_mensal",
        uniqueConstraints = @UniqueConstraint(
                name = "uq_meta_mensal_negocio_mes",
                columnNames = {"negocio_id", "mes"}
        )
)
@Getter
@Setter
@NoArgsConstructor
public class MetaMensalEntity {

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "negocio_id", nullable = false)
    private NegocioEntity negocio;

    /** Formato yyyy-MM */
    @Column(name = "mes", nullable = false, length = 7, columnDefinition = "char(7)")
    private String mes;

    @Column(name = "valor_meta", nullable = false, precision = 14, scale = 4)
    private BigDecimal valorMeta = BigDecimal.ZERO;

    @Column(name = "dias_funcionamento", nullable = false)
    private short diasFuncionamento = 26;

    @Column(name = "criado_em", nullable = false)
    private OffsetDateTime criadoEm;

    @Column(name = "atualizado_em", nullable = false)
    private OffsetDateTime atualizadoEm;

    @Version
    private Long version;
}
