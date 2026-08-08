package com.custocerto.infrastructure.persistence.entity;

import com.custocerto.domain.model.CategoriaDespesaVariavel;
import com.custocerto.domain.model.FormaPagamento;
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
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "despesa_variavel")
@Getter
@Setter
@NoArgsConstructor
public class DespesaVariavelEntity {

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "negocio_id", nullable = false)
    private NegocioEntity negocio;

    @Column(name = "data_competencia", nullable = false)
    private LocalDate dataCompetencia;

    @Column(nullable = false, precision = 14, scale = 4)
    private BigDecimal valor;

    @JdbcTypeCode(SqlTypes.NAMED_ENUM)
    @Column(name = "forma_pagamento", nullable = false)
    private FormaPagamento formaPagamento;

    @Column(nullable = false, length = 500)
    private String descricao;

    @JdbcTypeCode(SqlTypes.NAMED_ENUM)
    @Column(nullable = false)
    private CategoriaDespesaVariavel categoria;

    @Column(name = "mes_referencia", nullable = false, insertable = false, updatable = false)
    private LocalDate mesReferencia;

    @Column(name = "criado_em", nullable = false)
    private OffsetDateTime criadoEm;

    @Column(name = "atualizado_em", nullable = false)
    private OffsetDateTime atualizadoEm;

    @Version
    private Long version;
}
