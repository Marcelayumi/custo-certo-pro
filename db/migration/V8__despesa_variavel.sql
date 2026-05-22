CREATE TABLE despesa_variavel (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    negocio_id          UUID NOT NULL REFERENCES negocio (id) ON DELETE CASCADE,
    data_competencia    DATE NOT NULL,
    valor               NUMERIC(14, 4) NOT NULL CONSTRAINT chk_despesa_valor CHECK (valor > 0),
    forma_pagamento     forma_pagamento NOT NULL,
    descricao           VARCHAR(500) NOT NULL,
    mes_referencia      DATE NOT NULL GENERATED ALWAYS AS ((date_trunc('month', data_competencia::timestamp))::date) STORED
        CONSTRAINT chk_despesa_mes_referencia_primeiro_dia CHECK (EXTRACT(DAY FROM mes_referencia) = 1),
    criado_em           TIMESTAMPTZ NOT NULL DEFAULT now(),
    atualizado_em       TIMESTAMPTZ NOT NULL DEFAULT now(),
    version             BIGINT NOT NULL DEFAULT 0
);

COMMENT ON TABLE despesa_variavel IS 'Lançamentos de despesas variáveis por competência (não misturar com taxa de venda).';
COMMENT ON COLUMN despesa_variavel.mes_referencia IS 'Primeiro dia do mês de competência (DATE), derivado de data_competencia.';
