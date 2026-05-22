package com.custocerto.infrastructure.persistence.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "custo_fixo")
@Getter
@Setter
@NoArgsConstructor
public class CustoFixoEntity {

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "negocio_id", nullable = false)
    private NegocioEntity negocio;

    @Column(nullable = false, length = 200)
    private String nome;

    @Column(name = "valor_mensal", nullable = false, precision = 14, scale = 4)
    private BigDecimal valorMensal;

    @Column(nullable = false)
    private boolean ativo = true;

    @Column(nullable = false)
    private boolean compartilhado;

    @Column(name = "percentual_negocio", nullable = false, precision = 5, scale = 2)
    private BigDecimal percentualNegocio = new BigDecimal("100");

    @Column(name = "excluido_em")
    private OffsetDateTime excluidoEm;

    @Column(name = "criado_em", nullable = false)
    private OffsetDateTime criadoEm;

    @Column(name = "atualizado_em", nullable = false)
    private OffsetDateTime atualizadoEm;

    @Version
    private Long version;
}
