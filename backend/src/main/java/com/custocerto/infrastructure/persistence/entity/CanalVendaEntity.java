package com.custocerto.infrastructure.persistence.entity;

import com.custocerto.domain.model.TipoCanalVenda;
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
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "canal_venda")
@Getter
@Setter
@NoArgsConstructor
public class CanalVendaEntity {

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "negocio_id", nullable = false)
    private NegocioEntity negocio;

    @Column(nullable = false, length = 200)
    private String nome;

    @JdbcTypeCode(SqlTypes.NAMED_ENUM)
    @Column(name = "tipo", nullable = false)
    private TipoCanalVenda tipo;

    @Column(name = "taxa_percentual", nullable = false, precision = 8, scale = 4)
    private BigDecimal taxaPercentual = BigDecimal.ZERO;

    @Column(name = "taxa_fixa", nullable = false, precision = 14, scale = 4)
    private BigDecimal taxaFixa = BigDecimal.ZERO;

    @Column(nullable = false)
    private boolean ativo = true;

    @Column(length = 500)
    private String observacao;

    @Column(name = "excluido_em")
    private OffsetDateTime excluidoEm;

    @Column(name = "criado_em", nullable = false)
    private OffsetDateTime criadoEm;

    @Column(name = "atualizado_em", nullable = false)
    private OffsetDateTime atualizadoEm;

    @Version
    private Long version;
}
