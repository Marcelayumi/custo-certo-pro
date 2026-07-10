package com.custocerto.infrastructure.persistence.entity;

import com.custocerto.domain.model.TipoItemComposicao;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.util.UUID;

@Entity
@Table(name = "ficha_tecnica_item_revisao")
@Getter
@Setter
@NoArgsConstructor
public class FichaTecnicaItemRevisaoEntity {

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "revisao_id", nullable = false)
    private FichaTecnicaRevisaoEntity revisao;

    @Column(name = "tipo_item", nullable = false, length = 20)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    private TipoItemComposicao tipoItem = TipoItemComposicao.INSUMO;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "insumo_id")
    private InsumoEntity insumo;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "preparo_produto_id")
    private ProdutoEntity preparoProduto;

    @Column(nullable = false, precision = 14, scale = 6)
    private BigDecimal quantidade;

    @Column(name = "custo_linha", nullable = false, precision = 14, scale = 4)
    private BigDecimal custoLinha;

    @Column(nullable = false)
    private short ordem;
}
