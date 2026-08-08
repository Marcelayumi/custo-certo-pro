-- Canais de venda, formas de pagamento, modalidades de entrega e cenários de precificação por produto.

CREATE TABLE canal_venda (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    negocio_id          UUID NOT NULL REFERENCES negocio (id) ON DELETE CASCADE,
    nome                VARCHAR(200) NOT NULL,
    taxa_percentual     NUMERIC(8, 4) NOT NULL DEFAULT 0,
    taxa_fixa           NUMERIC(14, 4) NOT NULL DEFAULT 0,
    ativo               BOOLEAN NOT NULL DEFAULT TRUE,
    observacao          VARCHAR(500),
    excluido_em         TIMESTAMPTZ,
    criado_em           TIMESTAMPTZ NOT NULL DEFAULT now(),
    atualizado_em       TIMESTAMPTZ NOT NULL DEFAULT now(),
    version             BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT chk_canal_taxa_pct_nao_neg CHECK (taxa_percentual >= 0 AND taxa_percentual <= 100),
    CONSTRAINT chk_canal_taxa_fixa_nao_neg CHECK (taxa_fixa >= 0)
);

CREATE INDEX idx_canal_venda_negocio ON canal_venda (negocio_id) WHERE excluido_em IS NULL;

CREATE TABLE forma_pagamento_venda (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    negocio_id          UUID NOT NULL REFERENCES negocio (id) ON DELETE CASCADE,
    nome                VARCHAR(200) NOT NULL,
    taxa_percentual     NUMERIC(8, 4) NOT NULL DEFAULT 0,
    taxa_fixa           NUMERIC(14, 4) NOT NULL DEFAULT 0,
    ativo               BOOLEAN NOT NULL DEFAULT TRUE,
    observacao          VARCHAR(500),
    excluido_em         TIMESTAMPTZ,
    criado_em           TIMESTAMPTZ NOT NULL DEFAULT now(),
    atualizado_em       TIMESTAMPTZ NOT NULL DEFAULT now(),
    version             BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT chk_fp_taxa_pct_nao_neg CHECK (taxa_percentual >= 0 AND taxa_percentual <= 100),
    CONSTRAINT chk_fp_taxa_fixa_nao_neg CHECK (taxa_fixa >= 0)
);

CREATE INDEX idx_forma_pagamento_venda_negocio ON forma_pagamento_venda (negocio_id) WHERE excluido_em IS NULL;

CREATE TABLE modalidade_entrega (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    negocio_id            UUID NOT NULL REFERENCES negocio (id) ON DELETE CASCADE,
    nome                  VARCHAR(200) NOT NULL,
    custo_medio           NUMERIC(14, 4) NOT NULL DEFAULT 0,
    valor_cobrado_cliente NUMERIC(14, 4) NOT NULL DEFAULT 0,
    ativo                 BOOLEAN NOT NULL DEFAULT TRUE,
    observacao            VARCHAR(500),
    excluido_em           TIMESTAMPTZ,
    criado_em             TIMESTAMPTZ NOT NULL DEFAULT now(),
    atualizado_em         TIMESTAMPTZ NOT NULL DEFAULT now(),
    version               BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT chk_entrega_custo_nao_neg CHECK (custo_medio >= 0),
    CONSTRAINT chk_entrega_cobrado_nao_neg CHECK (valor_cobrado_cliente >= 0)
);

CREATE INDEX idx_modalidade_entrega_negocio ON modalidade_entrega (negocio_id) WHERE excluido_em IS NULL;

CREATE TABLE cenario_precificacao_produto (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    negocio_id            UUID NOT NULL REFERENCES negocio (id) ON DELETE CASCADE,
    produto_id            UUID NOT NULL REFERENCES produto (id) ON DELETE CASCADE,
    canal_venda_id        UUID REFERENCES canal_venda (id) ON DELETE SET NULL,
    forma_pagamento_id    UUID REFERENCES forma_pagamento_venda (id) ON DELETE SET NULL,
    modalidade_entrega_id UUID REFERENCES modalidade_entrega (id) ON DELETE SET NULL,
    preco_sugerido        NUMERIC(14, 4) NOT NULL,
    lucro_liquido         NUMERIC(14, 4) NOT NULL,
    margem_liquida_pct    NUMERIC(8, 4) NOT NULL,
    principal             BOOLEAN NOT NULL DEFAULT FALSE,
    excluido_em           TIMESTAMPTZ,
    criado_em             TIMESTAMPTZ NOT NULL DEFAULT now(),
    atualizado_em         TIMESTAMPTZ NOT NULL DEFAULT now(),
    version               BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT chk_cenario_preco_pos CHECK (preco_sugerido > 0)
);

CREATE INDEX idx_cenario_precificacao_produto_negocio
    ON cenario_precificacao_produto (negocio_id, produto_id)
    WHERE excluido_em IS NULL;
