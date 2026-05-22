package com.custocerto.infrastructure.persistence.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import lombok.AllArgsConstructor;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.io.Serializable;
import java.util.UUID;

@Embeddable
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@EqualsAndHashCode
public class ProdutoTaxaVendaPk implements Serializable {

    @Column(name = "produto_id", nullable = false)
    private UUID produtoId;

    @Column(name = "taxa_venda_id", nullable = false)
    private UUID taxaVendaId;
}
