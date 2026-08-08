-- Meta de faturamento por mês/ano (não reutiliza meta de outros meses).
CREATE TABLE meta_mensal (
    id                  UUID PRIMARY KEY,
    negocio_id          UUID NOT NULL REFERENCES negocio (id),
    mes                 CHAR(7) NOT NULL,
    valor_meta          NUMERIC(14, 4) NOT NULL DEFAULT 0
        CONSTRAINT chk_meta_mensal_valor CHECK (valor_meta >= 0),
    dias_funcionamento  SMALLINT NOT NULL DEFAULT 26
        CONSTRAINT chk_meta_mensal_dias CHECK (dias_funcionamento >= 1 AND dias_funcionamento <= 31),
    criado_em           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    atualizado_em       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    version             BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT uq_meta_mensal_negocio_mes UNIQUE (negocio_id, mes),
    CONSTRAINT chk_meta_mensal_formato CHECK (mes ~ '^[0-9]{4}-[0-9]{2}$')
);

CREATE INDEX idx_meta_mensal_negocio ON meta_mensal (negocio_id);

-- Preserva a meta global atual apenas no mês corrente (não propaga para meses passados).
INSERT INTO meta_mensal (id, negocio_id, mes, valor_meta, dias_funcionamento, criado_em, atualizado_em, version)
SELECT gen_random_uuid(),
       c.negocio_id,
       to_char(CURRENT_DATE, 'YYYY-MM'),
       c.meta_faturamento_mensal,
       c.dias_funcionamento_mes,
       NOW(),
       NOW(),
       0
FROM configuracao_negocio c
WHERE c.meta_faturamento_mensal > 0
ON CONFLICT (negocio_id, mes) DO NOTHING;
