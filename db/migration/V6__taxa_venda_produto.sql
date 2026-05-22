CREATE TABLE taxa_venda (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    negocio_id      UUID NOT NULL REFERENCES negocio (id) ON DELETE CASCADE,
    nome            VARCHAR(200) NOT NULL,
    tipo            tipo_taxa_venda NOT NULL,
    valor           NUMERIC(14, 4) NOT NULL CONSTRAINT chk_taxa_valor_nao_neg CHECK (valor >= 0),
    ativa           BOOLEAN NOT NULL DEFAULT TRUE,
    excluido_em     TIMESTAMPTZ,
    criado_em       TIMESTAMPTZ NOT NULL DEFAULT now(),
    atualizado_em   TIMESTAMPTZ NOT NULL DEFAULT now(),
    version         BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT chk_taxa_percentual CHECK (
        tipo <> 'PERCENTUAL_SOBRE_PRECO'::tipo_taxa_venda
        OR (valor >= 0 AND valor <= 100)
    )
);

COMMENT ON TABLE taxa_venda IS 'Catálogo de taxas de venda (cartão, marketplace, etc.); separado de despesas variáveis.';

CREATE TABLE produto_taxa_venda (
    negocio_id      UUID NOT NULL REFERENCES negocio (id) ON DELETE CASCADE,
    produto_id      UUID NOT NULL REFERENCES produto (id) ON DELETE CASCADE,
    taxa_venda_id   UUID NOT NULL REFERENCES taxa_venda (id) ON DELETE RESTRICT,
    criado_em       TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (produto_id, taxa_venda_id)
);

COMMENT ON TABLE produto_taxa_venda IS 'Associação N:N produto e taxa de venda.';
