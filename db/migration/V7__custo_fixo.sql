CREATE TABLE custo_fixo (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    negocio_id              UUID NOT NULL REFERENCES negocio (id) ON DELETE CASCADE,
    nome                    VARCHAR(200) NOT NULL,
    valor_mensal            NUMERIC(14, 4) NOT NULL CONSTRAINT chk_custo_fixo_valor CHECK (valor_mensal >= 0),
    ativo                   BOOLEAN NOT NULL DEFAULT TRUE,
    compartilhado           BOOLEAN NOT NULL DEFAULT FALSE,
    percentual_negocio      NUMERIC(5, 2) NOT NULL DEFAULT 100
        CONSTRAINT chk_custo_fixo_pct_negocio CHECK (percentual_negocio >= 0 AND percentual_negocio <= 100),
    excluido_em             TIMESTAMPTZ,
    criado_em               TIMESTAMPTZ NOT NULL DEFAULT now(),
    atualizado_em           TIMESTAMPTZ NOT NULL DEFAULT now(),
    version                 BIGINT NOT NULL DEFAULT 0
);

COMMENT ON TABLE custo_fixo IS 'Despesas fixas mensais; rateio parcial quando negócio em casa (compartilhado).';
