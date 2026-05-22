CREATE TABLE insumo (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    negocio_id                  UUID NOT NULL REFERENCES negocio (id) ON DELETE CASCADE,
    nome                        VARCHAR(300) NOT NULL,
    tipo                        tipo_insumo NOT NULL,
    unidade_medida              unidade_medida NOT NULL,
    preco_lote                  NUMERIC(14, 4) NOT NULL CONSTRAINT chk_insumo_preco_lote CHECK (preco_lote >= 0),
    quantidade_lote             NUMERIC(14, 4) NOT NULL CONSTRAINT chk_insumo_qtd_lote CHECK (quantidade_lote > 0),
    preco_unitario_calculado    NUMERIC(14, 6) NOT NULL CONSTRAINT chk_insumo_preco_unitario CHECK (preco_unitario_calculado >= 0),
    ativo                       BOOLEAN NOT NULL DEFAULT TRUE,
    excluido_em                 TIMESTAMPTZ,
    criado_em                   TIMESTAMPTZ NOT NULL DEFAULT now(),
    atualizado_em               TIMESTAMPTZ NOT NULL DEFAULT now(),
    version                     BIGINT NOT NULL DEFAULT 0
);

COMMENT ON TABLE insumo IS 'Ingredientes e embalagens; custo unitário derivado do lote.';
