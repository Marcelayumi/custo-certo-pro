-- Tipo de canal de venda e preços por produto/canal.

CREATE TYPE tipo_canal_venda AS ENUM (
    'BALCAO',
    'IFOOD',
    'WHATSAPP',
    'DELIVERY',
    'REVENDA',
    'OUTRO'
);

ALTER TABLE canal_venda
    ADD COLUMN tipo tipo_canal_venda NOT NULL DEFAULT 'OUTRO';

COMMENT ON COLUMN canal_venda.tipo IS 'Classificação do canal (Balcão, iFood, etc.). Nome pode ser personalizado quando tipo = OUTRO.';

CREATE TABLE produto_preco_canal (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    negocio_id            UUID NOT NULL REFERENCES negocio (id) ON DELETE CASCADE,
    produto_id            UUID NOT NULL REFERENCES produto (id) ON DELETE CASCADE,
    canal_venda_id        UUID NOT NULL REFERENCES canal_venda (id) ON DELETE CASCADE,
    preco_base_referencia NUMERIC(14, 4) NOT NULL,
    preco_sugerido        NUMERIC(14, 4) NOT NULL,
    preco_salvo           NUMERIC(14, 4) NOT NULL,
    ultimo_reajuste_em    TIMESTAMPTZ NOT NULL DEFAULT now(),
    excluido_em           TIMESTAMPTZ,
    criado_em             TIMESTAMPTZ NOT NULL DEFAULT now(),
    atualizado_em         TIMESTAMPTZ NOT NULL DEFAULT now(),
    version               BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT chk_ppc_preco_sugerido_pos CHECK (preco_sugerido >= 0),
    CONSTRAINT chk_ppc_preco_salvo_pos CHECK (preco_salvo > 0),
    CONSTRAINT chk_ppc_preco_base_pos CHECK (preco_base_referencia >= 0)
);

CREATE UNIQUE INDEX ux_produto_preco_canal_ativo
    ON produto_preco_canal (produto_id, canal_venda_id)
    WHERE excluido_em IS NULL;

CREATE INDEX idx_produto_preco_canal_negocio_produto
    ON produto_preco_canal (negocio_id, produto_id)
    WHERE excluido_em IS NULL;

COMMENT ON TABLE produto_preco_canal IS 'Preço de venda por produto e canal, independente do preço base do produto.';
COMMENT ON COLUMN produto_preco_canal.preco_base_referencia IS 'Preço base do produto no momento do último reajuste deste canal.';
COMMENT ON COLUMN produto_preco_canal.ultimo_reajuste_em IS 'Data do último preço salvo; base para histórico futuro.';
