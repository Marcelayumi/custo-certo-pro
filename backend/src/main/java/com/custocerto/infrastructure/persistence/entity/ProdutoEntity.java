package com.custocerto.infrastructure.persistence.entity;

import com.custocerto.domain.model.CategoriaProduto;
import com.custocerto.domain.model.TipoProdutoBanco;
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
@Table(name = "produto")
@Getter
@Setter
@NoArgsConstructor
public class ProdutoEntity {

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "negocio_id", nullable = false)
    private NegocioEntity negocio;

    @Column(nullable = false, length = 300)
    private String nome;

    @JdbcTypeCode(SqlTypes.NAMED_ENUM)
    @Column(name = "tipo", nullable = false)
    private TipoProdutoBanco tipo;

    @Column(name = "preco_venda", nullable = false, precision = 14, scale = 4)
    private BigDecimal precoVenda;

    @Column(name = "custo_compra", precision = 14, scale = 4)
    private BigDecimal custoCompra;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal rendimento = BigDecimal.ONE;

    @JdbcTypeCode(SqlTypes.NAMED_ENUM)
    @Column(name = "unidade_rendimento")
    private UnidadeMedida unidadeRendimento;

    @Column(name = "tempo_producao_minutos", nullable = false)
    private int tempoProducaoMinutos;

    @JdbcTypeCode(SqlTypes.NAMED_ENUM)
    @Column(name = "categoria")
    private CategoriaProduto categoria;

    @Column(nullable = false)
    private boolean ativo = true;

    @Column(name = "incluir_custo_fixo_precificacao", nullable = false)
    private boolean incluirCustoFixoPrecificacao = false;

    @Column(name = "excluido_em")
    private OffsetDateTime excluidoEm;

    @Column(name = "criado_em", nullable = false)
    private OffsetDateTime criadoEm;

    @Column(name = "atualizado_em", nullable = false)
    private OffsetDateTime atualizadoEm;

    @Version
    private Long version;
}
