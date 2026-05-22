package com.custocerto.infrastructure.persistence.entity;

import com.custocerto.domain.model.TipoInsumo;
import com.custocerto.domain.model.UnidadeMedida;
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
@Table(name = "insumo")
@Getter
@Setter
@NoArgsConstructor
public class InsumoEntity {

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "negocio_id", nullable = false)
    private NegocioEntity negocio;

    @Column(nullable = false, length = 300)
    private String nome;

    @JdbcTypeCode(SqlTypes.NAMED_ENUM)
    @Column(name = "tipo", nullable = false)
    private TipoInsumo tipo;

    @JdbcTypeCode(SqlTypes.NAMED_ENUM)
    @Column(name = "unidade_medida", nullable = false)
    private UnidadeMedida unidadeMedida;

    @Column(name = "preco_lote", nullable = false, precision = 14, scale = 4)
    private BigDecimal precoLote;

    @Column(name = "quantidade_lote", nullable = false, precision = 14, scale = 4)
    private BigDecimal quantidadeLote;

    @Column(name = "preco_unitario_calculado", nullable = false, precision = 14, scale = 6)
    private BigDecimal precoUnitarioCalculado;

    @Column(nullable = false)
    private boolean ativo = true;

    @Column(name = "excluido_em")
    private OffsetDateTime excluidoEm;

    @Column(name = "criado_em", nullable = false)
    private OffsetDateTime criadoEm;

    @Column(name = "atualizado_em", nullable = false)
    private OffsetDateTime atualizadoEm;

    @Version
    private Long version;
}
