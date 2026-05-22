CREATE TABLE faturamento_diario (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    negocio_id              UUID NOT NULL REFERENCES negocio (id) ON DELETE CASCADE,
    data                    DATE NOT NULL,
    valor_total             NUMERIC(14, 4) NOT NULL CONSTRAINT chk_fat_valor_total CHECK (valor_total >= 0),
    detalhar_pagamento      BOOLEAN NOT NULL DEFAULT FALSE,
    valor_credito           NUMERIC(14, 4) NOT NULL DEFAULT 0 CONSTRAINT chk_fat_credito CHECK (valor_credito >= 0),
    valor_debito            NUMERIC(14, 4) NOT NULL DEFAULT 0 CONSTRAINT chk_fat_debito CHECK (valor_debito >= 0),
    valor_pix               NUMERIC(14, 4) NOT NULL DEFAULT 0 CONSTRAINT chk_fat_pix CHECK (valor_pix >= 0),
    valor_dinheiro          NUMERIC(14, 4) NOT NULL DEFAULT 0 CONSTRAINT chk_fat_dinheiro CHECK (valor_dinheiro >= 0),
    criado_em               TIMESTAMPTZ NOT NULL DEFAULT now(),
    atualizado_em           TIMESTAMPTZ NOT NULL DEFAULT now(),
    version                 BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT uq_faturamento_negocio_data UNIQUE (negocio_id, data),
    CONSTRAINT chk_faturamento_meios_iguais_total CHECK (
        detalhar_pagamento = FALSE
        OR valor_total = valor_credito + valor_debito + valor_pix + valor_dinheiro
    )
);

COMMENT ON TABLE faturamento_diario IS 'Faturamento por dia; unicidade por negócio e data; meios devem fechar com total quando detalhar_pagamento.';
