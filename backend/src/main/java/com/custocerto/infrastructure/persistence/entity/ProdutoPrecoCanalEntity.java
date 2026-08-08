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
@Table(name = "produto_preco_canal")
@Getter
@Setter
@NoArgsConstructor
public class ProdutoPrecoCanalEntity {

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "negocio_id", nullable = false)
    private NegocioEntity negocio;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "produto_id", nullable = false)
    private ProdutoEntity produto;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "canal_venda_id", nullable = false)
    private CanalVendaEntity canalVenda;

    @Column(name = "preco_base_referencia", nullable = false, precision = 14, scale = 4)
    private BigDecimal precoBaseReferencia;

    @Column(name = "preco_sugerido", nullable = false, precision = 14, scale = 4)
    private BigDecimal precoSugerido;

    @Column(name = "preco_salvo", nullable = false, precision = 14, scale = 4)
    private BigDecimal precoSalvo;

    @Column(name = "ultimo_reajuste_em", nullable = false)
    private OffsetDateTime ultimoReajusteEm;

    @Column(name = "excluido_em")
    private OffsetDateTime excluidoEm;

    @Column(name = "criado_em", nullable = false)
    private OffsetDateTime criadoEm;

    @Column(name = "atualizado_em", nullable = false)
    private OffsetDateTime atualizadoEm;

    @Version
    private Long version;
}
