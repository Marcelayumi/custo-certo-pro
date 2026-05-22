CREATE TABLE fechamento_mensal (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    negocio_id          UUID NOT NULL REFERENCES negocio (id) ON DELETE CASCADE,
    mes_referencia      DATE NOT NULL
        CONSTRAINT chk_fechamento_mes_primeiro_dia CHECK (EXTRACT(DAY FROM mes_referencia) = 1),
    fechado_em          TIMESTAMPTZ NOT NULL DEFAULT now(),
    fechado_por         VARCHAR(255),
    hash_conteudo       VARCHAR(64),
    observacao          VARCHAR(1000),
    CONSTRAINT uq_fechamento_negocio_mes UNIQUE (negocio_id, mes_referencia)
);

COMMENT ON TABLE fechamento_mensal IS 'Registro de fechamento mensal por negócio (mês = primeiro dia).';

CREATE TABLE fechamento_mensal_snapshot (
    fechamento_id                   UUID PRIMARY KEY REFERENCES fechamento_mensal (id) ON DELETE CASCADE,
    faturamento_total               NUMERIC(14, 4) NOT NULL,
    custos_fixos_efetivos_total     NUMERIC(14, 4) NOT NULL,
    despesas_variaveis_total        NUMERIC(14, 4) NOT NULL,
    resultado                       NUMERIC(14, 4) NOT NULL,
    margem_percentual               NUMERIC(7, 4),
    volume_vendas_usado_no_rateio   INTEGER,
    json_detalhamento               JSONB
);

COMMENT ON TABLE fechamento_mensal_snapshot IS 'Totais congelados no fechamento; imutável após insert.';

CREATE TABLE fechamento_mensal_snapshot_item_fixo (
    fechamento_id       UUID NOT NULL REFERENCES fechamento_mensal (id) ON DELETE CASCADE,
    custo_fixo_id       UUID NOT NULL REFERENCES custo_fixo (id) ON DELETE RESTRICT,
    nome                VARCHAR(200) NOT NULL,
    valor_aplicado      NUMERIC(14, 4) NOT NULL,
    PRIMARY KEY (fechamento_id, custo_fixo_id)
);

COMMENT ON TABLE fechamento_mensal_snapshot_item_fixo IS 'Detalhamento opcional dos fixos efetivos no snapshot.';
