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
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(
        name = "faturamento_diario",
        uniqueConstraints = @UniqueConstraint(
                name = "uq_faturamento_negocio_data",
                columnNames = {"negocio_id", "data"}
        )
)
@Getter
@Setter
@NoArgsConstructor
public class FaturamentoDiarioEntity {

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "negocio_id", nullable = false)
    private NegocioEntity negocio;

    @Column(name = "data", nullable = false)
    private LocalDate dia;

    @Column(name = "valor_total", nullable = false, precision = 14, scale = 4)
    private BigDecimal valorTotal;

    @Column(name = "detalhar_pagamento", nullable = false)
    private boolean detalharPagamento;

    @Column(name = "valor_credito", nullable = false, precision = 14, scale = 4)
    private BigDecimal valorCredito = BigDecimal.ZERO;

    @Column(name = "valor_debito", nullable = false, precision = 14, scale = 4)
    private BigDecimal valorDebito = BigDecimal.ZERO;

    @Column(name = "valor_pix", nullable = false, precision = 14, scale = 4)
    private BigDecimal valorPix = BigDecimal.ZERO;

    @Column(name = "valor_dinheiro", nullable = false, precision = 14, scale = 4)
    private BigDecimal valorDinheiro = BigDecimal.ZERO;

    @Column(name = "criado_em", nullable = false)
    private OffsetDateTime criadoEm;

    @Column(name = "atualizado_em", nullable = false)
    private OffsetDateTime atualizadoEm;

    @Version
    private Long version;
}
