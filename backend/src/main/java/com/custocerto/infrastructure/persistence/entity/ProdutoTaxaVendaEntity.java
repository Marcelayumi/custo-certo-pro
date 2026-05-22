package com.custocerto.infrastructure.persistence.entity;

import jakarta.persistence.Column;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "produto_taxa_venda")
@Getter
@Setter
@NoArgsConstructor
public class ProdutoTaxaVendaEntity {

    @EmbeddedId
    private ProdutoTaxaVendaPk id;

    @Column(name = "negocio_id", nullable = false)
    private UUID negocioId;

    @Column(name = "criado_em", nullable = false)
    private OffsetDateTime criadoEm;
}
