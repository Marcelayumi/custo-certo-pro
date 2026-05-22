package com.custocerto.infrastructure.persistence.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(
        name = "ficha_tecnica_revisao",
        uniqueConstraints = @UniqueConstraint(
                name = "uq_ficha_revisao_ficha_numero",
                columnNames = {"ficha_tecnica_id", "numero_revisao"}
        )
)
@Getter
@Setter
@NoArgsConstructor
public class FichaTecnicaRevisaoEntity {

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "ficha_tecnica_id", nullable = false)
    private FichaTecnicaEntity fichaTecnica;

    @Column(name = "numero_revisao", nullable = false)
    private int numeroRevisao;

    @Column(name = "custo_total_materiais", nullable = false, precision = 14, scale = 4)
    private BigDecimal custoTotalMateriais;

    @Column(name = "registrado_em", nullable = false)
    private OffsetDateTime registradoEm;

    @Column(name = "registrado_por", length = 255)
    private String registradoPor;
}
