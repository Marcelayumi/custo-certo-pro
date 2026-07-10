-- Preparos (bases de produção) reutilizáveis em fichas técnicas.

ALTER TYPE tipo_produto ADD VALUE IF NOT EXISTS 'PREPARO';

ALTER TABLE produto
    ADD COLUMN IF NOT EXISTS unidade_rendimento unidade_medida;

COMMENT ON COLUMN produto.unidade_rendimento IS 'Unidade do rendimento para produtos PREPARO (ex.: g, ml).';

-- Composição polimórfica: insumo/embalagem OU preparo (produto).

ALTER TABLE ficha_tecnica_item
    ADD COLUMN IF NOT EXISTS tipo_item VARCHAR(20) NOT NULL DEFAULT 'INSUMO';

ALTER TABLE ficha_tecnica_item
    ALTER COLUMN insumo_id DROP NOT NULL;

ALTER TABLE ficha_tecnica_item
    ADD COLUMN IF NOT EXISTS preparo_produto_id UUID REFERENCES produto (id) ON DELETE RESTRICT;

UPDATE ficha_tecnica_item
SET tipo_item = 'INSUMO'
WHERE insumo_id IS NOT NULL AND tipo_item = 'INSUMO';

ALTER TABLE ficha_tecnica_item
    DROP CONSTRAINT IF EXISTS uq_ficha_item_ficha_insumo;

ALTER TABLE ficha_tecnica_item
    ADD CONSTRAINT chk_ficha_item_tipo_ref CHECK (
        (tipo_item IN ('INSUMO', 'EMBALAGEM') AND insumo_id IS NOT NULL AND preparo_produto_id IS NULL)
        OR (tipo_item = 'PREPARO' AND preparo_produto_id IS NOT NULL AND insumo_id IS NULL)
    );

CREATE UNIQUE INDEX IF NOT EXISTS uq_ficha_item_ficha_insumo
    ON ficha_tecnica_item (ficha_tecnica_id, insumo_id)
    WHERE insumo_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_ficha_item_ficha_preparo
    ON ficha_tecnica_item (ficha_tecnica_id, preparo_produto_id)
    WHERE preparo_produto_id IS NOT NULL;

-- Histórico de revisões

ALTER TABLE ficha_tecnica_item_revisao
    ADD COLUMN IF NOT EXISTS tipo_item VARCHAR(20) NOT NULL DEFAULT 'INSUMO';

ALTER TABLE ficha_tecnica_item_revisao
    ALTER COLUMN insumo_id DROP NOT NULL;

ALTER TABLE ficha_tecnica_item_revisao
    ADD COLUMN IF NOT EXISTS preparo_produto_id UUID REFERENCES produto (id) ON DELETE RESTRICT;

ALTER TABLE ficha_tecnica_item_revisao
    ADD CONSTRAINT chk_ficha_item_rev_tipo_ref CHECK (
        (tipo_item IN ('INSUMO', 'EMBALAGEM') AND insumo_id IS NOT NULL AND preparo_produto_id IS NULL)
        OR (tipo_item = 'PREPARO' AND preparo_produto_id IS NOT NULL AND insumo_id IS NULL)
    );
