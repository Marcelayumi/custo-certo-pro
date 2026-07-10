package com.custocerto.domain.model;

/**
 * Tipo exposto na API. {@link #PRODUCAO} persiste como {@code UNITARIO} ou {@code RECEITA} no PostgreSQL.
 */
public enum TipoProduto {
    PRODUCAO,
    REVENDA,
    PREPARO
}
