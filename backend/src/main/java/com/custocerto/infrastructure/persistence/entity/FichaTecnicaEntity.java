package com.custocerto.infrastructure.persistence.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToOne;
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
        name = "ficha_tecnica",
        uniqueConstraints = @UniqueConstraint(name = "uq_ficha_tecnica_negocio_produto", columnNames = {"negocio_id", "produto_id"})
)
@Getter
@Setter
@NoArgsConstructor
public class FichaTecnicaEntity {

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "negocio_id", nullable = false)
    private NegocioEntity negocio;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "produto_id", nullable = false, unique = true)
    private ProdutoEntity produto;

    @Column(name = "revisao_atual", nullable = false)
    private int revisaoAtual = 1;

    @Column(name = "custo_total_materiais", nullable = false, precision = 14, scale = 4)
    private BigDecimal custoTotalMateriais = BigDecimal.ZERO;

    @Column(name = "criado_em", nullable = false)
    private OffsetDateTime criadoEm;

    @Column(name = "atualizado_em", nullable = false)
    private OffsetDateTime atualizadoEm;

    @Version
    private Long version;
}
