-- Composição atual (1:1 com produto não revenda — regra de aplicação na camada de serviço).

CREATE TABLE ficha_tecnica (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    negocio_id                  UUID NOT NULL REFERENCES negocio (id) ON DELETE CASCADE,
    produto_id                  UUID NOT NULL REFERENCES produto (id) ON DELETE CASCADE,
    revisao_atual               INTEGER NOT NULL DEFAULT 1 CONSTRAINT chk_ficha_revisao_positiva CHECK (revisao_atual >= 1),
    custo_total_materiais       NUMERIC(14, 4) NOT NULL DEFAULT 0 CONSTRAINT chk_ficha_custo_total CHECK (custo_total_materiais >= 0),
    criado_em                   TIMESTAMPTZ NOT NULL DEFAULT now(),
    atualizado_em               TIMESTAMPTZ NOT NULL DEFAULT now(),
    version                     BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT uq_ficha_tecnica_negocio_produto UNIQUE (negocio_id, produto_id)
);

COMMENT ON TABLE ficha_tecnica IS 'Cabeçalho da ficha técnica atual por produto.';

CREATE TABLE ficha_tecnica_item (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ficha_tecnica_id    UUID NOT NULL REFERENCES ficha_tecnica (id) ON DELETE CASCADE,
    insumo_id           UUID NOT NULL REFERENCES insumo (id) ON DELETE RESTRICT,
    quantidade          NUMERIC(14, 6) NOT NULL CONSTRAINT chk_ficha_item_qtd CHECK (quantidade > 0),
    custo_linha         NUMERIC(14, 4) NOT NULL CONSTRAINT chk_ficha_item_custo CHECK (custo_linha >= 0),
    ordem               SMALLINT NOT NULL DEFAULT 0,
    CONSTRAINT uq_ficha_item_ficha_insumo UNIQUE (ficha_tecnica_id, insumo_id)
);

COMMENT ON TABLE ficha_tecnica_item IS 'Linhas da composição atual; custo_linha snapshot no save.';

-- Histórico imutável por revisão

CREATE TABLE ficha_tecnica_revisao (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ficha_tecnica_id        UUID NOT NULL REFERENCES ficha_tecnica (id) ON DELETE CASCADE,
    numero_revisao          INTEGER NOT NULL CONSTRAINT chk_ficha_revisao_numero CHECK (numero_revisao >= 1),
    custo_total_materiais   NUMERIC(14, 4) NOT NULL CONSTRAINT chk_ficha_rev_custo CHECK (custo_total_materiais >= 0),
    registrado_em           TIMESTAMPTZ NOT NULL DEFAULT now(),
    registrado_por          VARCHAR(255),
    CONSTRAINT uq_ficha_revisao_ficha_numero UNIQUE (ficha_tecnica_id, numero_revisao)
);

COMMENT ON TABLE ficha_tecnica_revisao IS 'Revisões imutáveis da ficha para auditoria e consulta histórica.';

CREATE TABLE ficha_tecnica_item_revisao (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    revisao_id          UUID NOT NULL REFERENCES ficha_tecnica_revisao (id) ON DELETE CASCADE,
    insumo_id           UUID NOT NULL REFERENCES insumo (id) ON DELETE RESTRICT,
    quantidade          NUMERIC(14, 6) NOT NULL CONSTRAINT chk_ficha_item_rev_qtd CHECK (quantidade > 0),
    custo_linha         NUMERIC(14, 4) NOT NULL CONSTRAINT chk_ficha_item_rev_custo CHECK (custo_linha >= 0),
    ordem               SMALLINT NOT NULL DEFAULT 0
);

COMMENT ON TABLE ficha_tecnica_item_revisao IS 'Itens congelados por revisão.';
